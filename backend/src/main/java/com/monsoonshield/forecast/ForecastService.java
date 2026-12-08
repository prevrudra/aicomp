package com.monsoonshield.forecast;

import com.monsoonshield.AppConfig.Settings;
import com.monsoonshield.engine.FloodEngine;
import com.monsoonshield.engine.Storm;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.stream.IntStream;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;

/** Turns the Open-Meteo forecast and its 51 ECMWF ensemble members into flood chances for each locality. */
@Service
public class ForecastService {

    /** Drains half blocked: an assumption, stated in the app, as no survey of their current state is public. */
    public static final double TYPICAL_BLOCKAGE = 0.5;
    /** Five-day rain above which soil counts as already wet (SCS condition III, growing season). */
    private static final double WET_SOIL_MM = 53;
    private static final int DAYS = 3, PAST_DAYS = 5, STORM_HOURS = 6;
    private static final double LAT = 23.1702, LON = 79.9325;
    private static final Duration FRESH = Duration.ofMinutes(20);

    private final AiClient ai;
    private final RestClient forecast, ensemble;
    private Forecast cached;

    public ForecastService(Settings settings, AiClient ai) {
        this.ai = ai;
        this.forecast = AiClient.client(settings.forecastUrl(), Duration.ofSeconds(10));
        this.ensemble = AiClient.client(settings.ensembleUrl(), Duration.ofSeconds(15));
    }

    public record Hour(String time, double mm) {
    }

    /** Share of ensemble members, 0-1, in which the place reaches 15 cm. */
    public record Chance(String id, double flooded) {
    }

    /** lowMm and highMm hold the middle 80% of ensemble members. */
    public record Day(LocalDate date, double rainMm, RainCategory category, double lowMm, double highMm,
                      double chanceHeavy, List<Chance> places) {
    }

    /** @param aiAvailable false when locality chances are missing because the AI service did not answer */
    public record Forecast(Instant fetchedAt, double pastFiveDaysMm, boolean soilWet, boolean aiAvailable,
                           int members, List<Hour> hours, List<Day> days) {
    }

    public synchronized Forecast latest() {
        if (cached == null || !cached.aiAvailable() || cached.fetchedAt().isBefore(Instant.now().minus(FRESH))) {
            cached = fetch();
        }
        return cached;
    }

    private Forecast fetch() {
        JsonNode main = hourly(forecast, "/v1/forecast?latitude={lat}&longitude={lon}&hourly=precipitation"
                + "&past_days=" + PAST_DAYS + "&forecast_days=" + DAYS + "&timezone=Asia/Kolkata");
        double[] all = rain(main.get("precipitation"));
        int start = PAST_DAYS * 24;
        double past = Arrays.stream(all, 0, start).sum();
        boolean wet = past > WET_SOIL_MM;
        double[] next = Arrays.copyOfRange(all, start, start + DAYS * 24);
        List<Hour> hours = IntStream.range(0, next.length)
                .mapToObj(i -> new Hour(main.get("time").get(start + i).asString(), next[i])).toList();

        JsonNode ens = hourly(ensemble, "/v1/ensemble?latitude={lat}&longitude={lon}&hourly=precipitation"
                + "&models=ecmwf_ifs025&forecast_days=" + DAYS + "&timezone=Asia/Kolkata");
        List<double[]> members = new ArrayList<>();
        ens.properties().forEach(e -> {
            if (e.getKey().startsWith("precipitation")) members.add(rain(e.getValue()));
        });

        List<Storm> storms = new ArrayList<>();
        for (int d = 0; d < DAYS; d++) {
            for (double[] m : members) {
                storms.add(new Storm(worstWindow(m, d * 24, STORM_HOURS), STORM_HOURS, TYPICAL_BLOCKAGE, wet));
            }
        }
        Optional<AiClient.Prediction> predicted = ai.predict(storms);

        List<Day> days = new ArrayList<>();
        for (int d = 0; d < DAYS; d++) {
            int from = d * 24, first = d * members.size();
            double[] totals = members.stream().mapToDouble(m -> Arrays.stream(m, from, from + 24).sum()).sorted().toArray();
            double total = Arrays.stream(next, from, from + 24).sum();
            List<Chance> places = predicted.map(p -> IntStream.range(0, p.ids().size()).mapToObj(k -> {
                long wetMembers = IntStream.range(first, first + members.size())
                        .filter(s -> p.depthM()[s][k] >= FloodEngine.FLOOD_DEPTH).count();
                return new Chance(p.ids().get(k), (double) wetMembers / members.size());
            }).sorted(Comparator.comparingDouble(Chance::flooded).reversed()).toList()).orElse(List.of());
            days.add(new Day(LocalDate.parse(hours.get(from).time().substring(0, 10)), round(total), RainCategory.of(total),
                    round(quantile(totals, 0.1)), round(quantile(totals, 0.9)),
                    (double) Arrays.stream(totals).filter(v -> v >= 64.5).count() / totals.length, places));
        }
        return new Forecast(Instant.now(), round(past), wet, predicted.isPresent(), members.size(), hours, days);
    }

    private static JsonNode hourly(RestClient client, String uri) {
        JsonNode body = client.get().uri(uri, LAT, LON).retrieve().body(JsonNode.class);
        if (body == null || !body.has("hourly")) throw new IllegalStateException("Forecast service sent no hourly data");
        return body.get("hourly");
    }

    private static double[] rain(JsonNode values) {
        return IntStream.range(0, values.size()).mapToDouble(i -> values.get(i).asDouble(0)).toArray();
    }

    /** Most rain in any run of `hours` hours starting within the day. */
    static double worstWindow(double[] mm, int from, int hours) {
        double best = 0;
        for (int s = from; s < from + 24 && s + hours <= mm.length; s++) {
            best = Math.max(best, Arrays.stream(mm, s, s + hours).sum());
        }
        return best;
    }

    private static double quantile(double[] sorted, double q) {
        return sorted[(int) Math.round(q * (sorted.length - 1))];
    }

    private static double round(double v) {
        return Math.round(v * 10) / 10.0;
    }
}
