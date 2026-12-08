package com.monsoonshield.forecast;

import com.monsoonshield.AppConfig.Settings;
import com.monsoonshield.engine.Storm;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/** Client for the Python emulator, which predicts locality depths for many storms at once. */
@Component
public class AiClient {

    private static final Logger log = LoggerFactory.getLogger(AiClient.class);

    private final RestClient http;

    public AiClient(Settings settings) {
        this.http = client(settings.aiUrl(), Duration.ofSeconds(5));
    }

    /** depthM[storm][place], places in the order of ids. */
    public record Prediction(List<String> ids, double[][] depthM) {
    }

    private record Request(List<Storm> storms) {
    }

    /** Empty when the AI service is not running; callers carry on without probabilities. */
    public Optional<Prediction> predict(List<Storm> storms) {
        try {
            return Optional.ofNullable(http.post().uri("/predict").contentType(MediaType.APPLICATION_JSON)
                    .body(new Request(storms)).retrieve().body(Prediction.class));
        } catch (RestClientException e) {
            log.warn("AI service unavailable: {}", e.getMessage());
            return Optional.empty();
        }
    }

    static RestClient client(String baseUrl, Duration timeout) {
        JdkClientHttpRequestFactory f = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1).connectTimeout(Duration.ofSeconds(3)).build());
        f.setReadTimeout(timeout);
        return RestClient.builder().baseUrl(baseUrl).requestFactory(f).build();
    }
}
