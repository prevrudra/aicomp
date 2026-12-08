package com.monsoonshield;

import com.monsoonshield.data.CityData;
import com.monsoonshield.engine.FloodEngine;
import com.monsoonshield.engine.LocalityDepths;
import com.monsoonshield.engine.Storm;
import java.io.PrintWriter;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;
import java.util.SplittableRandom;

/**
 * Runs the engine without the web server, for the Python steps.
 * <pre>
 *   map   DATA_DIR OUT.bin RAIN_MM HOURS BLOCKAGE WET   peak depth grid, float32
 *   train DATA_DIR OUT.csv RUNS                         random storms and the depth at each locality
 * </pre>
 */
public final class EngineCli {

    public static void main(String[] a) throws Exception {
        CityData city = CityData.load(Path.of(a[1]));
        FloodEngine engine = new FloodEngine(city.terrain());
        if (a[0].equals("map")) {
            long t0 = System.nanoTime();
            FloodEngine.Result r = engine.run(new Storm(Double.parseDouble(a[3]), Double.parseDouble(a[4]),
                    Double.parseDouble(a[5]), Boolean.parseBoolean(a[6])), 24);
            ByteBuffer b = ByteBuffer.allocate(r.maxDepth().length * 4).order(ByteOrder.LITTLE_ENDIAN);
            b.asFloatBuffer().put(r.maxDepth());
            Files.write(Path.of(a[2]), b.array());
            System.out.printf(Locale.ROOT, "%.1f s, mass error %.3f%%%n", (System.nanoTime() - t0) / 1e9, r.massError() * 100);
        } else {
            train(city, engine, Path.of(a[2]), Integer.parseInt(a[3]));
        }
    }

    private static void train(CityData city, FloodEngine engine, Path out, int runs) throws Exception {
        SplittableRandom rnd = new SplittableRandom(2026);
        try (PrintWriter w = new PrintWriter(Files.newBufferedWriter(out))) {
            w.print("rain_mm,hours,blockage,wet");
            city.localities().forEach(l -> w.print("," + l.id()));
            w.println();
            for (int k = 0; k < runs; k++) {
                double hours = Math.exp(rnd.nextDouble(Math.log(1), Math.log(12)));
                double rain = 5 + 245 * Math.pow(rnd.nextDouble(), 1.4);
                rain = Math.min(rain, 90 * hours);
                Storm s = new Storm(rain, hours, rnd.nextDouble(), rnd.nextBoolean());
                FloodEngine.Result r = engine.run(s, 1);
                w.printf(Locale.ROOT, "%.3f,%.3f,%.4f,%d", s.rainMm(), s.durationHours(), s.drainBlockage(), s.soilWet() ? 1 : 0);
                city.localities().forEach(l -> w.printf(Locale.ROOT, ",%.4f",
                        LocalityDepths.at(city.terrain(), r, l.lat(), l.lon()).depthM()));
                w.println();
                if (k % 50 == 49) System.out.println((k + 1) + "/" + runs);
            }
        }
    }
}
