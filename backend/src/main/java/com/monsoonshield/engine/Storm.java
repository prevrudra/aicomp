package com.monsoonshield.engine;

/**
 * One storm over the whole city.
 *
 * @param rainMm        total rain, mm
 * @param durationHours how long it falls
 * @param drainBlockage share of drain and nallah capacity lost to silt, waste or unfinished work, 0-1
 * @param soilWet       true when several wet days came before (antecedent moisture condition III)
 */
public record Storm(double rainMm, double durationHours, double drainBlockage, boolean soilWet) {

    private static final double PEAK_AT = 0.4;

    /** Cumulative rain in mm by time t. Intensity rises to a peak at 40% of the storm, then falls away. */
    public double cumulativeMm(double hours) {
        double x = Math.max(0, Math.min(1, hours / durationHours));
        double share = x < PEAK_AT ? x * x / PEAK_AT : 1 - (1 - x) * (1 - x) / (1 - PEAK_AT);
        return rainMm * share;
    }

    public double peakIntensity() {
        return 2 * rainMm / durationHours;
    }
}
