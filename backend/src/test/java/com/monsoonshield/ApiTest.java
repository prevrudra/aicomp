package com.monsoonshield;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

// A real server, because some settings bind differently without one
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {"spring.datasource.url=jdbc:h2:mem:test", "monsoon.ai-url=http://localhost:1"})
@AutoConfigureMockMvc
class ApiTest {

    @Autowired
    MockMvc mvc;

    private static final String CHAMBER = "{\"kind\":\"OPEN_CHAMBER\",\"lat\":23.168,\"lon\":79.934,\"note\":\" near the park \"}";

    @Test
    void reportIsListedUntilTwoPeopleSayItIsFixed() throws Exception {
        String body = mvc.perform(post("/api/reports").contentType(MediaType.APPLICATION_JSON).content(CHAMBER))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.note").value("near the park"))
                .andReturn().getResponse().getContentAsString();
        String id = body.replaceAll(".*\"id\":(\\d+).*", "$1");
        mvc.perform(post("/api/reports/" + id + "/seen").with(visitor("10.0.0.1"))).andExpect(jsonPath("$.seen").value(2));
        mvc.perform(post("/api/reports/" + id + "/fixed").with(visitor("10.0.0.2"))).andExpect(jsonPath("$.fixed").value(1));
        // The same person cannot take it off the map alone
        mvc.perform(post("/api/reports/" + id + "/fixed").with(visitor("10.0.0.2"))).andExpect(status().isConflict());
        mvc.perform(get("/api/reports")).andExpect(jsonPath("$", hasSize(1)));
        mvc.perform(post("/api/reports/" + id + "/fixed").with(visitor("10.0.0.3"))).andExpect(status().isOk());
        mvc.perform(get("/api/reports")).andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(post("/api/reports/999999/seen")).andExpect(status().isNotFound());
    }

    private static RequestPostProcessor visitor(String address) {
        return request -> {
            request.setRemoteAddr(address);
            return request;
        };
    }

    @Test
    void oneVisitorCannotFloodTheMapWithReports() throws Exception {
        for (int i = 0; i < 20; i++) {
            mvc.perform(post("/api/reports/999999/seen").with(visitor("10.0.0.9"))).andExpect(status().isNotFound());
        }
        mvc.perform(post("/api/reports/999999/seen").with(visitor("10.0.0.9")))
                .andExpect(status().isTooManyRequests()).andExpect(header().string("Retry-After", "60"))
                .andExpect(jsonPath("$.detail").isNotEmpty());
        mvc.perform(post("/api/reports/999999/seen").with(visitor("10.0.0.10"))).andExpect(status().isNotFound());
    }

    @Test
    void cityFilesAreServed() throws Exception {
        mvc.perform(get("/api/city")).andExpect(jsonPath("$.localities", hasSize(23)))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"));
        mvc.perform(get("/api/facilities")).andExpect(status().isOk()).andExpect(jsonPath("$[0].name").isNotEmpty());
        mvc.perform(get("/api/evidence")).andExpect(status().isOk()).andExpect(jsonPath("$.validation.reported").value(23));
        mvc.perform(get("/api/layers/drains")).andExpect(status().isOk());
    }

    @Test
    void badInputIsRejected() throws Exception {
        mvc.perform(post("/api/reports").contentType(MediaType.APPLICATION_JSON)
                .content(CHAMBER.replace("23.168", "28.6"))).andExpect(status().isBadRequest());
        mvc.perform(post("/api/reports").contentType(MediaType.APPLICATION_JSON)
                .content("{\"kind\":\"OPEN_CHAMBER\"}")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/simulation?rainMm=5000&hours=3&blockage=0.5&wet=false")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/layers/..%2Fterrain")).andExpect(status().is4xxClientError());
    }

    @Test
    void simulationRanksPlacesByDepth() throws Exception {
        mvc.perform(get("/api/simulation?rainMm=90&hours=1&blockage=0.5&wet=false")).andExpect(status().isOk())
                .andExpect(jsonPath("$.localities", hasSize(23)))
                .andExpect(jsonPath("$.rainByFrame", hasSize(36)))
                .andExpect(jsonPath("$.localities[0].depthCm").isNumber())
                .andExpect(jsonPath("$.localities[?(@.id=='sadar')].level").value("WATCH"));
    }

    @Test
    void curveSaysSoWhenTheAiServiceIsDown() throws Exception {
        mvc.perform(get("/api/places/ranital/curve")).andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.detail").value("The AI service is not running"));
        mvc.perform(get("/api/places/nowhere/curve")).andExpect(status().isNotFound());
    }
}
