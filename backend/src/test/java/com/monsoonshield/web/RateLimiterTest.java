package com.monsoonshield.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;

class RateLimiterTest {

    private final AtomicLong now = new AtomicLong(600_000);
    private final RateLimiter limiter = new RateLimiter(2, now::get);

    @Test
    void stopsAVisitorAtTheLimitWithoutAffectingOthers() {
        assertThat(limiter.allow("a")).isTrue();
        assertThat(limiter.allow("a")).isTrue();
        assertThat(limiter.allow("a")).isFalse();
        assertThat(limiter.allow("b")).isTrue();
    }

    @Test
    void startsAgainEachMinute() {
        for (int i = 0; i < 3; i++) limiter.allow("a");
        now.addAndGet(60_000);
        assertThat(limiter.allow("a")).isTrue();
    }
}
