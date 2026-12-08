package com.monsoonshield.engine;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.util.Arrays;
import java.util.function.IntToDoubleFunction;
import org.junit.jupiter.api.Test;

class FloodEngineTest {

    private static final int N = 30;

    /** A 30 x 30 paved plot with the given ground height and no drains. */
    private static Terrain plot(IntToDoubleFunction height, float cover, int channel) {
        int n = N * N;
        float[] z = new float[n], cn = new float[n], cov = new float[n], chan = new float[n], rough = new float[n];
        int[] nearest = new int[n];
        for (int i = 0; i < n; i++) z[i] = (float) height.applyAsDouble(i);
        Arrays.fill(cn, 98);
        Arrays.fill(cov, cover);
        Arrays.fill(rough, 0.05f);
        Arrays.fill(nearest, channel);
        if (channel >= 0) chan[channel] = 1;
        return new Terrain(N, N, 60, 0, 0, 1, 1, z, cn, cov, chan, rough, nearest, new byte[n]);
    }

    private static double bowl(int i) {
        return Math.hypot(i / N - 15, i % N - 15) * 0.2;
    }

    @Test
    void everyDropIsAccountedFor() {
        var r = new FloodEngine(plot(FloodEngineTest::bowl, 0, -1)).run(new Storm(100, 3, 0.5, false), 6);
        assertThat(r.massError()).isLessThan(1e-6);
        assertThat(r.rainM3()).isCloseTo(0.1 * N * N * 3600, within(1.0));
        assertThat(r.frames()).hasSize(6);
    }

    @Test
    void waterCollectsAtTheBottomOfABowlAndNotOnTheRim() {
        var r = new FloodEngine(plot(FloodEngineTest::bowl, 0, -1)).run(new Storm(100, 3, 0.5, false), 6);
        assertThat(r.maxDepth()[15 * N + 15]).isGreaterThan(0.3f);
        assertThat(r.maxDepth()[2 * N + 2]).isLessThan(0.15f);
    }

    @Test
    void rainOnAFlatPlotStaysLevelAndNeverExceedsTheRunoff() {
        var r = new FloodEngine(plot(i -> 0, 0, -1)).run(new Storm(50, 1, 0, false), 3);
        float[] atEndOfRain = r.frames().get(0);
        double runoff = FloodEngine.excessMm(50, 25400.0 / 98 - 254) / 1000;
        assertThat((double) atEndOfRain[15 * N + 15]).isBetween(0.9 * runoff, 1.001 * runoff);
        assertThat(atEndOfRain[15 * N + 10]).isCloseTo(atEndOfRain[10 * N + 15], within(1e-5f));
        assertThat(atEndOfRain[15 * N + 10]).isCloseTo(atEndOfRain[15 * N + 19], within(1e-5f));
    }

    /** Ground falling to the east with a 1 m hollow in the middle. */
    private static double hollowOnASlope(int i) {
        return (N - i % N) * 0.1 - (i == 15 * N + 15 ? 1 : 0);
    }

    @Test
    void cleanDrainsFloodLessThanBlockedOnes() {
        Terrain t = plot(FloodEngineTest::hollowOnASlope, 1, 15 * N + 28);
        float clean = new FloodEngine(t).run(new Storm(15, 3, 0, false), 2).maxDepth()[15 * N + 15];
        float blocked = new FloodEngine(t).run(new Storm(15, 3, 1, false), 2).maxDepth()[15 * N + 15];
        assertThat(clean).isLessThan(blocked * 0.9f);
    }

    @Test
    void drainsDoNotCarryWaterUphill() {
        // The only nallah stands 10 m above every street
        int nallah = 15 * N + 1;
        Terrain uphill = plot(i -> i == nallah ? 10 : bowl(i), 1, nallah);
        Terrain none = plot(i -> i == nallah ? 10 : bowl(i), 0, nallah);
        float with = new FloodEngine(uphill).run(new Storm(60, 3, 0, false), 2).maxDepth()[15 * N + 15];
        float without = new FloodEngine(none).run(new Storm(60, 3, 0, false), 2).maxDepth()[15 * N + 15];
        assertThat(with).isCloseTo(without, within(1e-4f));
    }

    @Test
    void runoffFollowsTheCurveNumberMethod() {
        // CN 80, 100 mm: S = 63.5 mm, Q = (100 - 12.7)^2 / (100 + 50.8)
        assertThat(FloodEngine.excessMm(100, 63.5)).isCloseTo(50.54, within(0.01));
        assertThat(FloodEngine.excessMm(10, 63.5)).isZero();
    }

    @Test
    void designRainMatchesTheCityDrainageReport() {
        assertThat(FloodEngine.DESIGN_MM_PER_HOUR).isCloseTo(11.95, within(0.01));
    }

    @Test
    void stormDeliversAllItsRain() {
        Storm s = new Storm(108.2, 5, 0.5, false);
        assertThat(s.cumulativeMm(0)).isZero();
        assertThat(s.cumulativeMm(5)).isEqualTo(108.2, within(1e-9));
        assertThat(s.cumulativeMm(2)).isCloseTo(108.2 * 0.4, within(1e-9));
    }
}
