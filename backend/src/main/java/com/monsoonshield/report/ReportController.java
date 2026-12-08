package com.monsoonshield.report;

import com.monsoonshield.data.CityData;
import com.monsoonshield.engine.Terrain;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private static final Duration SHOWN_FOR = Duration.ofDays(60);

    private final ReportRepository reports;
    private final Terrain terrain;

    public ReportController(ReportRepository reports, CityData city) {
        this.reports = reports;
        this.terrain = city.terrain();
    }

    public record NewReport(@NotNull HazardReport.Kind kind, @NotNull Double lat, @NotNull Double lon, @Size(max = 280) String note) {
    }

    @GetMapping
    List<HazardReport> open() {
        return reports.open(Instant.now().minus(SHOWN_FOR));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    HazardReport create(@Valid @RequestBody NewReport r) {
        if (!(r.lat >= terrain.south() && r.lat <= terrain.north() && r.lon >= terrain.west() && r.lon <= terrain.east())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That point is outside Jabalpur");
        }
        String note = r.note == null || r.note.isBlank() ? null : r.note.strip();
        return reports.save(new HazardReport(r.kind, r.lat, r.lon, note, Instant.now()));
    }

    @PostMapping("/{id}/seen")
    @Transactional
    public HazardReport seen(@PathVariable long id) {
        return after(reports.addSeen(id), id);
    }

    @PostMapping("/{id}/fixed")
    @Transactional
    public HazardReport fixed(@PathVariable long id) {
        return after(reports.addFixed(id), id);
    }

    private HazardReport after(int updated, long id) {
        if (updated == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No such report");
        return reports.findById(id).orElseThrow();
    }
}
