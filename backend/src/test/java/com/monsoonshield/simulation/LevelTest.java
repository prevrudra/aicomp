package com.monsoonshield.simulation;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class LevelTest {

    @ParameterizedTest
    @CsvSource({"0.149, CLEAR", "0.15, FLOODED", "0.299, FLOODED", "0.3, DANGEROUS", "0.5, SEVERE"})
    void levelFollowsDepth(double metres, Level expected) {
        assertThat(Level.ofDepth(metres)).isEqualTo(expected);
    }

    @ParameterizedTest
    @CsvSource({"64.5, 1, WATCH", "64.4, 1, CLEAR", "64.5, 0, CLEAR"})
    void heavyRainPutsADryPlaceWithAFloodRecordOnWatch(double rainMm, int pastReports, Level expected) {
        assertThat(Level.of(0.05, rainMm, pastReports)).isEqualTo(expected);
    }
}
