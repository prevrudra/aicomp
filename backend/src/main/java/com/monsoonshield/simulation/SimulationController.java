package com.monsoonshield.simulation;

import com.monsoonshield.engine.Storm;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** GET, because a run depends only on its parameters and can be repeated or linked to. */
@RestController
@RequestMapping("/api/simulation")
public class SimulationController {

    private final SimulationService service;

    public SimulationController(SimulationService service) {
        this.service = service;
    }

    public record StormQuery(@DecimalMin("1") @DecimalMax("350") double rainMm,
                             @DecimalMin("1") @DecimalMax("12") double hours,
                             @DecimalMin("0") @DecimalMax("1") double blockage,
                             boolean wet) {
        Storm storm() {
            return new Storm(rainMm, hours, blockage, wet);
        }
    }

    @GetMapping
    SimulationService.Summary summary(@Valid StormQuery q) {
        return service.run(q.storm()).summary();
    }

    /** Depth grids as bytes (2 cm units), one per frame, followed by the peak-depth grid. */
    @GetMapping(value = "/depths", produces = MediaType.APPLICATION_OCTET_STREAM_VALUE)
    byte[] depths(@Valid StormQuery q) {
        return service.run(q.storm()).depths();
    }
}
