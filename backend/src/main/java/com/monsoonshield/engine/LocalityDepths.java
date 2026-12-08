package com.monsoonshield.engine;

import java.util.Arrays;

/** Reduces a flood map to one figure for a named place. */
public final class LocalityDepths {

    /** Place names are located to about this accuracy, so look at the surrounding streets, not one cell. */
    public static final double RADIUS_M = 250;

    private LocalityDepths() {
    }

    /**
     * @param depthM       peak depth reached by the worst tenth of the surrounding ground
     * @param hoursToFlood first time any of it passes 15 cm, or -1
     */
    public record Depth(double depthM, double hoursToFlood) {
    }

    public static Depth at(Terrain t, FloodEngine.Result r, double lat, double lon) {
        int[] cells = around(t, lat, lon);
        double[] depths = Arrays.stream(cells).mapToDouble(i -> r.maxDepth()[i]).sorted().toArray();
        double depth = depths.length == 0 ? 0 : depths[(int) Math.floor(0.9 * (depths.length - 1))];
        double first = depth < FloodEngine.FLOOD_DEPTH ? -1
                : Arrays.stream(cells).mapToDouble(i -> r.hoursToFlood()[i]).filter(v -> v >= 0).min().orElse(-1);
        return new Depth(depth, first);
    }

    private static int[] around(Terrain t, double lat, double lon) {
        int row = t.row(lat), col = t.column(lon), k = (int) Math.ceil(RADIUS_M / t.dx());
        int[] out = new int[(2 * k + 1) * (2 * k + 1)];
        int n = 0;
        for (int r = row - k; r <= row + k; r++) {
            for (int c = col - k; c <= col + k; c++) {
                if (r < 0 || c < 0 || r >= t.ny() || c >= t.nx()) continue;
                if (Math.hypot(r - row, c - col) * t.dx() > RADIUS_M) continue;
                int i = r * t.nx() + c;
                if (t.isGround(i)) out[n++] = i;
            }
        }
        return Arrays.copyOf(out, n);
    }
}
