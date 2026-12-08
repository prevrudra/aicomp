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
    private static final Duration FRESH = Duration.ofMinutes(20), RETRY = Duration.ofSeconds(30);

    private final AiClient ai;
    private final RestClient forecast, ensemble;
    private Forecast cached;
    private Instant nextFetch = Instant.MIN;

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

    /** Answers from memory while the forecast is fresh. After a failure it waits before asking the other services again. */
    public synchronized Forecast latest() {
        Instant now = Instant.now();
        if (now.isBefore(nextFetch)) {
            if (cached != null) return cached;
            throw new IllegalStateException("The weather service failed a moment ago");
        }
        nextFetch = now.plus(RETRY);
        Forecast fetched = fetch();
        cached = fetched;
        if (fetched.aiAvailable()) nextFetch = now.plus(FRESH);
        return fetched;
    }

    private Forecast fetch() {
        JsonNode main = hourly(forecast, "/v1/forecast?latitude={lat}&longitude={lon}&hourly=precipitation"
                + "&past_days=" + PAST_DAYS + "&forecast_days=" + DAYS + "&timezone=Asia/Kolkata");
        double[] all = rain(main.get("precipitation"));
        int start = PAST_DAYS * 24;
        double past = Arrays.stream(all, 0, start).sum();
        boolean wet = past > WET_SOIL_MM;
        List<Hour> hours = IntStream.range(start, start + DAYS * 24)
                .mapToObj(i -> new Hour(main.get("time").get(i).asString(), all[i])).toList();

        List<double[]> members = ensembleMembers();
        Optional<AiClient.Prediction> predicted = ai.predict(storms(members, wet));
        List<Day> days = IntStream.range(0, DAYS).mapToObj(d -> day(d, hours, members, predicted)).toList();
        return new Forecast(Instant.now(), round(past), wet, predicted.isPresent(), members.size(), hours, days);
    }

    /** Hourly rain from each version of the ECMWF forecast. */
    private List<double[]> ensembleMembers() {
        JsonNode hourly = hourly(ensemble, "/v1/ensemble?latitude={lat}&longitude={lon}&hourly=precipitation"
                + "&models=ecmwf_ifs025&forecast_days=" + DAYS + "&timezone=Asia/Kolkata");
        List<double[]> members = new ArrayList<>();
        hourly.properties().forEach(e -> {
            if (e.getKey().startsWith("precipitation")) members.add(rain(e.getValue()));
        });
        if (members.isEmpty()) throw new IllegalStateException("Ensemble service sent no members");
        return members;
    }

    /** The worst storm of each day in each member: all members for day 1, then day 2, then day 3. */
    private static List<Storm> storms(List<double[]> members, boolean wet) {
        return IntStream.range(0, DAYS).boxed().flatMap(d -> members.stream()
                .map(m -> new Storm(worstWindow(m, d * 24, STORM_HOURS), STORM_HOURS, TYPICAL_BLOCKAGE, wet))).toList();
    }

    private static Day day(int d, List<Hour> hours, List<double[]> members, Optional<AiClient.Prediction> predicted) {
        int from = d * 24;
        double total = hours.subList(from, from + 24).stream().mapToDouble(Hour::mm).sum();
        double[] totals = members.stream().mapToDouble(m -> Arrays.stream(m, from, from + 24).sum()).sorted().toArray();
        double chanceHeavy = (double) Arrays.stream(totals).filter(v -> v >= RainCategory.HEAVY_MM).count() / totals.length;
        List<Chance> places = predicted.map(p -> chances(p, d * members.size(), members.size())).orElse(List.of());
        return new Day(LocalDate.parse(hours.get(from).time().substring(0, 10)), round(total), RainCategory.of(total),
                round(quantile(totals, 0.1)), round(quantile(totals, 0.9)), chanceHeavy, places);
    }

    /** For each place, the share of `count` storms starting at `first` that flood it. Most likely first. */
    private static List<Chance> chances(AiClient.Prediction p, int first, int count) {
        return IntStream.range(0, p.ids().size()).mapToObj(place -> {
            long flooded = IntStream.range(first, first + count)
                    .filter(s -> p.depthM()[s][place] >= FloodEngine.FLOOD_DEPTH).count();
            return new Chance(p.ids().get(place), (double) flooded / count);
        }).sorted(Comparator.comparingDouble(Chance::flooded).reversed()).toList();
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
