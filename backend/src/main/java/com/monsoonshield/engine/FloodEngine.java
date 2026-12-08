package com.monsoonshield.engine;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.stream.IntStream;

/**
 * Two-dimensional rain-on-grid flood model.
 *
 * <p>Each step: rain becomes runoff (SCS curve number), street drains carry some of it to the nearest
 * nallah until that nallah is full, and the rest flows over the ground by the local inertial form of the
 * shallow water equations (Bates, Horritt and Fewtrell 2010), the scheme used in LISFLOOD-FP.
 */
public final class FloodEngine {

    /** 60-minute rain the city's drains were designed for: 303.42 / 60^0.79 mm/h (NGT O.A. 625/2024). */
    public static final double DESIGN_MM_PER_HOUR = 303.42 / Math.pow(60, 0.79);
    /** How long to keep running after the rain stops, so water can collect and drain. */
    public static final double TAIL_HOURS = 2;
    private static final double G = 9.81;
    private static final double MIN_FLOW_DEPTH = 1e-3;
    private static final double COURANT = 0.7;
    private static final double MAX_STEP = 30;

    /** Progress of one run. Depths are metres above street level, so a nallah within its banks reads 0. */
    public record Result(float[] maxDepth, float[] hoursToFlood, List<float[]> frames, double frameHours,
                         double rainM3, double infiltratedM3, double outflowM3, double storedM3) {
        /** Share of the rain the bookkeeping cannot account for. Should be close to zero. */
        public double massError() {
            return rainM3 == 0 ? 0 : Math.abs(rainM3 - infiltratedM3 - outflowM3 - storedM3) / rainM3;
        }
    }

    /** Depth at which hoursToFlood is recorded: water over a typical kerb. */
    public static final float FLOOD_DEPTH = 0.15f;

    private final Terrain t;

    public FloodEngine(Terrain terrain) {
        this.t = terrain;
    }

    public Result run(Storm storm, int frameCount) {
        final int nx = t.nx(), ny = t.ny(), n = t.size();
        final double dx = t.dx(), area = dx * dx;
        final double open = 1 - storm.drainBlockage();

        final double[] bed = new double[n], bank = new double[n], retention = new double[n];
        for (int i = 0; i < n; i++) {
            bank[i] = t.channelDepth()[i] * open;
            bed[i] = t.elevation()[i] - bank[i];
            double cn = t.curveNumber()[i];
            if (storm.soilWet()) cn = 23 * cn / (10 + 0.13 * cn);
            retention[i] = 25400 / cn - 254;
        }
        final double[] h = new double[n], qx = new double[n], qy = new double[n], keep = new double[n];
        final int[] outlets = IntStream.range(0, n).filter(i -> t.isRiver(i)
                || i < nx || i >= n - nx || i % nx == 0 || i % nx == nx - 1).toArray();
        final float[] maxDepth = new float[n], hoursToFlood = new float[n];
        Arrays.fill(hoursToFlood, -1);
        final List<float[]> frames = new ArrayList<>(frameCount);

        final double end = (storm.durationHours() + TAIL_HOURS) * 3600;
        final double frameEvery = end / frameCount;
        double time = 0, rainM3 = 0, infiltrated = 0, outflow = 0;

        while (time < end - 1e-6) {
            double deepest = IntStream.range(0, ny).parallel()
                    .mapToDouble(r -> rowMax(h, r * nx, nx)).max().orElse(0);
            double dt = Math.min(MAX_STEP, COURANT * dx / Math.sqrt(G * Math.max(deepest, 0.01)));
            dt = Math.min(dt, frameEvery * (frames.size() + 1) - time);
            dt = Math.max(dt, 1e-3);

            // 1. Rain, less what the ground absorbs
            double p0 = storm.cumulativeMm(time / 3600), p1 = storm.cumulativeMm((time + dt) / 3600);
            if (p1 > p0) {
                double runoff = 0;
                for (int i = 0; i < n; i++) {
                    double excess = (excessMm(p1, retention[i]) - excessMm(p0, retention[i])) / 1000;
                    h[i] += excess;
                    runoff += excess;
                }
                double fallen = (p1 - p0) / 1000 * n;
                rainM3 += fallen * area;
                infiltrated += (fallen - runoff) * area;
            }

            // 2. Street drains run by gravity to a lower nallah, and back up once it is full to the bank
            double capacity = DESIGN_MM_PER_HOUR / 1000 / 3600 * open * dt;
            for (int i = 0; i < n; i++) {
                int c = t.nearestChannel()[i];
                if (c < 0 || c == i || h[i] <= 0 || h[c] >= bank[c]) continue;
                if (h[i] + bed[i] <= h[c] + bed[c]) continue;
                double moved = Math.min(h[i], capacity * t.drainCover()[i]);
                h[i] -= moved;
                h[c] += moved;
            }

            // 3. Flow between neighbouring cells. qx[i] crosses the west face of cell i, qy[i] the north face.
            final double step = dt;
            IntStream.range(0, ny).parallel().forEach(r -> {
                for (int i = r * nx, c = 0; c < nx; c++, i++) {
                    qx[i] = c == 0 ? 0 : flux(qx[i], h, bed, i - 1, i, step, dx);
                    qy[i] = r == 0 ? 0 : flux(qy[i], h, bed, i - nx, i, step, dx);
                }
            });
            // A cell cannot lose more water than it holds
            scaleLimits(keep, h, qx, qy, step);
            IntStream.range(0, ny).parallel().forEach(r -> {
                for (int i = r * nx, c = 0; c < nx; c++, i++) {
                    if (c > 0) qx[i] *= keep[qx[i] > 0 ? i - 1 : i];
                    if (r > 0) qy[i] *= keep[qy[i] > 0 ? i - nx : i];
                }
            });
            final double now = time + dt;
            IntStream.range(0, ny).parallel().forEach(r -> {
                for (int i = r * nx, c = 0; c < nx; c++, i++) {
                    double net = qx[i] + qy[i];
                    if (c + 1 < nx) net -= qx[i + 1];
                    if (r + 1 < ny) net -= qy[i + nx];
                    h[i] = Math.max(0, h[i] + net * step / dx);
                    float street = (float) Math.max(0, h[i] - bank[i]);
                    if (street > maxDepth[i]) maxDepth[i] = street;
                    if (street >= FLOOD_DEPTH && hoursToFlood[i] < 0) hoursToFlood[i] = (float) (now / 3600);
                }
            });

            // 4. Water reaching a large river or the edge of the map leaves the city
            for (int i : outlets) {
                outflow += h[i];
                h[i] = 0;
            }

            time = now;
            if (time >= frameEvery * (frames.size() + 1) - 1e-2) {
                float[] f = new float[n];
                for (int i = 0; i < n; i++) f[i] = (float) Math.max(0, h[i] - bank[i]);
                frames.add(f);
            }
        }
        double stored = 0;
        for (double v : h) stored += v;
        return new Result(maxDepth, hoursToFlood, frames, frameEvery / 3600,
                rainM3, infiltrated, outflow * area, stored * area);
    }

    /** Runoff in mm after p mm of rain (USDA SCS method, initial abstraction 0.2 S). */
    static double excessMm(double p, double s) {
        double e = p - 0.2 * s;
        return e <= 0 ? 0 : e * e / (e + s);
    }

    /** Discharge per metre width from cell a to cell b, m2/s. */
    private double flux(double q, double[] h, double[] bed, int a, int b, double dt, double dx) {
        double levelA = h[a] + bed[a], levelB = h[b] + bed[b];
        double depth = Math.max(levelA, levelB) - Math.max(bed[a], bed[b]);
        if (depth < MIN_FLOW_DEPTH) return 0;
        double n = 0.5 * (t.roughness()[a] + t.roughness()[b]);
        double next = (q - G * depth * dt * (levelB - levelA) / dx)
                / (1 + G * dt * n * n * Math.abs(q) / (depth * depth * Math.cbrt(depth)));
        double critical = depth * Math.sqrt(G * depth);
        return Math.max(-critical, Math.min(critical, next));
    }

    private void scaleLimits(double[] keep, double[] h, double[] qx, double[] qy, double dt) {
        int nx = t.nx(), ny = t.ny();
        IntStream.range(0, ny).parallel().forEach(r -> {
            for (int i = r * nx, c = 0; c < nx; c++, i++) {
                double out = Math.max(0, -qx[i]) + Math.max(0, -qy[i]);
                if (c + 1 < nx) out += Math.max(0, qx[i + 1]);
                if (r + 1 < ny) out += Math.max(0, qy[i + nx]);
                double lost = out * dt / t.dx();
                keep[i] = lost > h[i] ? h[i] / lost : 1;
            }
        });
    }

    private static double rowMax(double[] h, int from, int count) {
        double m = 0;
        for (int i = from; i < from + count; i++) if (h[i] > m) m = h[i];
        return m;
    }
}
