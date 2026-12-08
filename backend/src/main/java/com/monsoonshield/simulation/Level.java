package com.monsoonshield.simulation;

/**
 * What a depth of standing water means for someone on the street. The 30 and 50 cm steps are the still-water
 * limits for small cars and large 4WDs in UNSW Water Research Laboratory report TR 2017/07.
 */
public enum Level {
    CLEAR, WATCH, FLOODED, DANGEROUS, SEVERE;

    private static final double HEAVY_RAIN_MM = 64.5;

    public static Level ofDepth(double metres) {
        if (metres >= 0.5) return SEVERE;
        if (metres >= 0.3) return DANGEROUS;
        if (metres >= 0.15) return FLOODED;
        return CLEAR;
    }

    /** The model misses some places that flood in life, so heavy rain always puts a place with a record on watch. */
    public static Level of(double metres, double rainMm, int pastReports) {
        Level byDepth = ofDepth(metres);
        return byDepth == CLEAR && pastReports > 0 && rainMm >= HEAVY_RAIN_MM ? WATCH : byDepth;
    }
}
