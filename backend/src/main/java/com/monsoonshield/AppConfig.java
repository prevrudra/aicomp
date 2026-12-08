package com.monsoonshield;

import com.monsoonshield.data.CityData;
import com.monsoonshield.engine.FloodEngine;
import java.io.IOException;
import java.nio.file.Path;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties(AppConfig.Settings.class)
public class AppConfig {

    @ConfigurationProperties("monsoon")
    public record Settings(String dataDir, String aiUrl, String forecastUrl, String ensembleUrl) {
        /** Bound as text because Spring reads a relative Path as a web resource once a server is running. */
        public Path file(String name) {
            return Path.of(dataDir, name);
        }
    }

    @Bean
    CityData cityData(Settings settings) throws IOException {
        return CityData.load(settings.file(""));
    }

    @Bean
    FloodEngine floodEngine(CityData city) {
        return new FloodEngine(city.terrain());
    }
}
