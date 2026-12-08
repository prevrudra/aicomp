package com.monsoonshield.simulation;

import com.monsoonshield.data.CityData;
import com.monsoonshield.engine.FloodEngine;
import com.monsoonshield.engine.LocalityDepths;
import com.monsoonshield.engine.Storm;
import com.monsoonshield.engine.Terrain;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;

@Service
public class SimulationService {

    public static final int FRAMES = 36;
    /** One byte per cell: depth in units of 2 cm, so 255 = 5.1 m. */
    public static final double BYTE_METRES = 0.02;
    private static final int CACHED_RUNS = 60;

    private final CityData city;
    private final FloodEngine engine;
    private final boolean warmUp;
    private final Map<Storm, CompletableFuture<Run>> cache = Collections.synchronizedMap(
            new LinkedHashMap<>(16, 0.75f, true) {
                @Override
                protected boolean removeEldestEntry(Map.Entry<Storm, CompletableFuture<Run>> e) {
                    return size() > CACHED_RUNS;
                }
            });

    public SimulationService(CityData city, FloodEngine engine, @Value("${monsoon.warm-up:false}") boolean warmUp) {
        this.city = city;
        this.engine = engine;
        this.warmUp = warmUp;
    }

    /** Works out the storms the app offers as buttons, and the README demo, so nobody waits for them on a slow server. */
    @EventListener(ApplicationReadyEvent.class)
    void warmUp() {
        if (!warmUp) return;
        Thread t = new Thread(() -> {
            for (double blockage : new double[] {0.5, 0, 0.9}) {
                for (Storm s : List.of(new Storm(108.2, 5, blockage, false), new Storm(119.6, 10, blockage, true),
                        new Storm(45, 1.5, blockage, false), new Storm(12, 1, blockage, false), new Storm(60, 3, blockage, false))) {
                    run(s);
                }
            }
        }, "warm-up");
        t.setDaemon(true);
        t.start();
    }

    public record LocalityResult(String id, double depthCm, Double hoursToFlood, Level level, int pastReports) {
    }

    /**
     * @param rainByFrame     rain fallen in each frame, mm
     * @param floodedKm2      built-up ground that reaches 15 cm or more
     * @param unsafeKm2       built-up ground that reaches 30 cm or more
     */
    public record Summary(Storm storm, double peakMmPerHour, double designMmPerHour, int frames, double frameHours,
                          List<Double> rainByFrame, List<Double> floodedKm2ByFrame, double floodedKm2, double unsafeKm2,
                          double runoffShare, List<LocalityResult> localities) {
    }

    public record Run(Summary summary, byte[] depths) {
    }

    /** Runs are deterministic, so identical requests share one result, including while it is still computing. */
    public Run run(Storm requested) {
        Storm storm = new Storm(round(requested.rainMm(), 1), round(requested.durationHours(), 2),
                round(requested.drainBlockage(), 2), requested.soilWet());
        CompletableFuture<Run> mine = new CompletableFuture<>();
        CompletableFuture<Run> existing = cache.putIfAbsent(storm, mine);
        if (existing != null) return existing.join();
        try {
            Run run = compute(storm);
            mine.complete(run);
            return run;
        } catch (RuntimeException | Error e) {
            cache.remove(storm, mine);
            mine.completeExceptionally(e);
            throw e;
        }
    }

    private synchronized Run compute(Storm storm) {
        Terrain t = city.terrain();
        FloodEngine.Result r = engine.run(storm, FRAMES);
        int n = t.size();
        byte[] bytes = new byte[n * (FRAMES + 1)];
        Double[] flooded = new Double[FRAMES], rain = new Double[FRAMES];
        for (int f = 0; f < FRAMES; f++) {
            float[] depth = r.frames().get(f);
            pack(t, depth, bytes, f * n);
            flooded[f] = round(builtArea(t, depth, Level.FLOODED_M), 2);
            rain[f] = round(storm.cumulativeMm((f + 1) * r.frameHours()) - storm.cumulativeMm(f * r.frameHours()), 2);
        }
        pack(t, r.maxDepth(), bytes, FRAMES * n);

        List<LocalityResult> places = city.localities().stream().map(l -> {
            LocalityDepths.Depth d = LocalityDepths.at(t, r, l.lat(), l.lon());
            return new LocalityResult(l.id(), round(d.depthM() * 100, 0), d.hoursToFlood() < 0 ? null : round(d.hoursToFlood(), 1),
                    Level.of(d.depthM(), storm.rainMm(), l.reports().size()), l.reports().size());
        }).sorted(Comparator.comparingDouble(LocalityResult::depthCm).reversed()).toList();

        return new Run(new Summary(storm, round(storm.peakIntensity(), 1), round(FloodEngine.DESIGN_MM_PER_HOUR, 1),
                FRAMES, r.frameHours(), List.of(rain), List.of(flooded),
                round(builtArea(t, r.maxDepth(), Level.FLOODED_M), 2), round(builtArea(t, r.maxDepth(), Level.DANGEROUS_M), 2),
                round(1 - r.infiltratedM3() / r.rainM3(), 2), places), bytes);
    }

    private static void pack(Terrain t, float[] depth, byte[] out, int at) {
        for (int i = 0; i < depth.length; i++) {
            out[at + i] = t.isWater(i) ? 0 : (byte) Math.min(255, Math.round(depth[i] / BYTE_METRES));
        }
    }

    private static double builtArea(Terrain t, float[] depth, double threshold) {
        int cells = 0;
        for (int i = 0; i < depth.length; i++) {
            if (depth[i] >= threshold && t.isBuilt(i) && t.isGround(i)) cells++;
        }
        return cells * t.dx() * t.dx() / 1e6;
    }

    private static double round(double v, int places) {
        double k = Math.pow(10, places);
        return Math.round(v * k) / k;
    }
}
