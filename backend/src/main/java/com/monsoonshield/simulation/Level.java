package com.monsoonshield.simulation;

import com.monsoonshield.forecast.RainCategory;

/**
 * What a depth of standing water means for someone on the street. The 30 and 50 cm steps are the still-water
 * limits for small cars and large 4WDs in UNSW Water Research Laboratory report TR 2017/07.
 */
public enum Level {
    CLEAR, WATCH, FLOODED, DANGEROUS, SEVERE;

    /** Depths in metres at which the street is flooded, unsafe for small cars and unsafe for large ones. */
    static final double FLOODED_M = 0.15, DANGEROUS_M = 0.3, SEVERE_M = 0.5;

    public static Level ofDepth(double metres) {
        if (metres >= SEVERE_M) return SEVERE;
        if (metres >= DANGEROUS_M) return DANGEROUS;
        if (metres >= FLOODED_M) return FLOODED;
        return CLEAR;
    }

    /** The model misses some places that flood in life, so heavy rain always puts a place with a record on watch. */
    public static Level of(double metres, double rainMm, int pastReports) {
        Level byDepth = ofDepth(metres);
        return byDepth == CLEAR && pastReports > 0 && rainMm >= RainCategory.HEAVY_MM ? WATCH : byDepth;
    }
}
