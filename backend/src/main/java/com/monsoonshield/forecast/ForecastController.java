package com.monsoonshield.forecast;

import com.monsoonshield.data.CityData;
import com.monsoonshield.engine.Storm;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.IntStream;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class ForecastController {

    private static final int[] RAIN = IntStream.rangeClosed(1, 40).map(i -> i * 5).toArray();
    private static final double[] BLOCKAGE = {0, ForecastService.TYPICAL_BLOCKAGE, 0.9};

    private final ForecastService forecasts;
    private final AiClient ai;
    private final CityData city;

    public ForecastController(ForecastService forecasts, AiClient ai, CityData city) {
        this.forecasts = forecasts;
        this.ai = ai;
        this.city = city;
    }

    @GetMapping("/forecast")
    ForecastService.Forecast forecast() {
        return forecasts.latest();
    }

    /** Depth in cm against rain, with drains clean, half blocked and nearly choked. */
    public record Curve(String id, double hours, int[] rainMm, List<double[]> depthCm, double[] blockage) {
    }

    @GetMapping("/places/{id}/curve")
    Curve curve(@PathVariable String id, @RequestParam(defaultValue = "3") double hours,
                @RequestParam(defaultValue = "false") boolean wet) {
        if (city.localities().stream().noneMatch(l -> l.id().equals(id))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown place");
        }
        if (!(hours >= 1 && hours <= 12)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "hours must be between 1 and 12");
        }
        List<Storm> storms = new ArrayList<>();
        for (double b : BLOCKAGE) for (int mm : RAIN) storms.add(new Storm(mm, hours, b, wet));
        AiClient.Prediction p = ai.predict(storms).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "The AI service is not running"));
        int place = p.ids().indexOf(id);
        List<double[]> series = IntStream.range(0, BLOCKAGE.length).mapToObj(b -> IntStream.range(0, RAIN.length)
                .mapToDouble(r -> Math.round(p.depthM()[b * RAIN.length + r][place] * 1000) / 10.0).toArray()).toList();
        return new Curve(id, hours, RAIN, series, BLOCKAGE);
    }

    @ExceptionHandler({RestClientException.class, IllegalStateException.class})
    ProblemDetail upstreamDown() {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_GATEWAY, "The weather service did not answer. Try again in a few minutes.");
    }
}
