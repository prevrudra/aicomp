package com.monsoonshield.forecast;

/** India Meteorological Department classes for 24-hour rainfall. */
public enum RainCategory {
    DRY, LIGHT, MODERATE, HEAVY, VERY_HEAVY, EXTREMELY_HEAVY;

    /** Where heavy rain starts, mm in 24 hours. */
    public static final double HEAVY_MM = 64.5;

    public static RainCategory of(double mm) {
        if (mm >= 204.5) return EXTREMELY_HEAVY;
        if (mm >= 115.6) return VERY_HEAVY;
        if (mm >= HEAVY_MM) return HEAVY;
        if (mm >= 15.6) return MODERATE;
        if (mm >= 0.1) return LIGHT;
        return DRY;
    }
}
