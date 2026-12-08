package com.monsoonshield.web;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.LongSupplier;

/** Counts requests per visitor in one-minute windows. Counts live in memory only and are dropped when the minute ends. */
final class RateLimiter {

    private static final long WINDOW_MS = 60_000;

    private final int perMinute;
    private final LongSupplier clock;
    private final Map<String, Integer> counts = new ConcurrentHashMap<>();
    private long window;

    RateLimiter(int perMinute, LongSupplier clock) {
        this.perMinute = perMinute;
        this.clock = clock;
    }

    boolean allow(String visitor) {
        startNewWindowIfDue();
        return counts.merge(visitor, 1, Integer::sum) <= perMinute;
    }

    private synchronized void startNewWindowIfDue() {
        long now = clock.getAsLong() / WINDOW_MS;
        if (now != window) {
            window = now;
            counts.clear();
        }
    }
}
