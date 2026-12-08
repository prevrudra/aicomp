package com.monsoonshield.forecast;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.monsoonshield.AppConfig.Settings;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Collections;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Runs the service against a small local server that plays Open-Meteo and the AI. */
class ForecastServiceTest {

    private HttpServer server;
    private final AtomicInteger weatherCalls = new AtomicInteger();
    private boolean weatherUp = true, aiUp = true;

    @BeforeEach
    void start() throws IOException {
        server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        answer("/v1/forecast", () -> {
            weatherCalls.incrementAndGet();
            return weatherUp ? hourly("\"precipitation\":" + rain(8 * 24, 1)) : null;
        });
        // Two versions of the weather: one dry, one with 5 mm every hour
        answer("/v1/ensemble", () -> hourly("\"precipitation\":" + rain(72, 0) + ",\"precipitation_member01\":" + rain(72, 5)));
        // Six storms, dry and wet in turn. Place a floods in the wet ones, place b never does
        answer("/predict", () -> aiUp ? "{\"ids\":[\"b\",\"a\"],\"depthM\":[[0,0],[0,0.4],[0,0],[0,0.4],[0,0],[0,0.4]]}" : null);
        server.start();
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    @Test
    void chanceIsTheShareOfForecastsThatFloodAPlace() {
        ForecastService.Forecast f = service().latest();
        assertThat(f.members()).isEqualTo(2);
        assertThat(f.pastFiveDaysMm()).isEqualTo(120);
        assertThat(f.soilWet()).isTrue();
        assertThat(f.days()).hasSize(3).allSatisfy(d -> {
            assertThat(d.rainMm()).isEqualTo(24);
            assertThat(d.category()).isEqualTo(RainCategory.MODERATE);
            assertThat(d.chanceHeavy()).isEqualTo(0.5);
            assertThat(d.places()).containsExactly(new ForecastService.Chance("a", 0.5), new ForecastService.Chance("b", 0));
        });
    }

    @Test
    void withoutTheAiItStillGivesRainAndDoesNotAskAgainAtOnce() {
        aiUp = false;
        ForecastService service = service();
        assertThat(service.latest().aiAvailable()).isFalse();
        assertThat(service.latest().days().get(0).places()).isEmpty();
        assertThat(weatherCalls).hasValue(1);
    }

    @Test
    void aWeatherFailureIsNotRepeatedForEveryVisitor() {
        weatherUp = false;
        ForecastService service = service();
        assertThatThrownBy(service::latest).isInstanceOf(RuntimeException.class);
        assertThatThrownBy(service::latest).isInstanceOf(IllegalStateException.class);
        assertThat(weatherCalls).hasValue(1);
    }

    @Test
    void worstWindowCanRunPastMidnight() {
        double[] mm = new double[48];
        mm[22] = mm[23] = mm[24] = 10;
        assertThat(ForecastService.worstWindow(mm, 0, 6)).isEqualTo(30);
        assertThat(ForecastService.worstWindow(mm, 24, 6)).isEqualTo(10);
    }

    private ForecastService service() {
        String url = "http://localhost:" + server.getAddress().getPort();
        Settings settings = new Settings("", url, url, url, 20, 240);
        return new ForecastService(settings, new AiClient(settings));
    }

    private interface Body {
        /** Null for a server error. */
        String get();
    }

    private void answer(String path, Body body) {
        server.createContext(path, exchange -> {
            exchange.getRequestBody().readAllBytes();
            String text = body.get();
            byte[] bytes = (text == null ? "{}" : text).getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(text == null ? 500 : 200, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
    }

    private static String rain(int hours, int mm) {
        return Collections.nCopies(hours, mm).toString();
    }

    private static String hourly(String series) {
        LocalDateTime first = LocalDateTime.of(2026, 7, 1, 0, 0);
        String times = IntStream.range(0, 8 * 24).mapToObj(h -> "\"" + first.plusHours(h) + "\"").collect(Collectors.joining(","));
        return "{\"hourly\":{\"time\":[" + times + "]," + series + "}}";
    }
}
