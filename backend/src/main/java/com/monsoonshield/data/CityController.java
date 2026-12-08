package com.monsoonshield.data;

import com.monsoonshield.AppConfig.Settings;
import com.monsoonshield.engine.Terrain;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.time.Duration;
import java.util.List;
import java.util.Set;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Static facts about the city: map layers, terrain, places with a flood record. */
@RestController
@RequestMapping("/api")
public class CityController {

    private static final Set<String> LAYERS = Set.of("drains", "roads", "water");
    private static final CacheControl DAY = CacheControl.maxAge(Duration.ofDays(1)).cachePublic();

    private final CityData city;
    private final Settings settings;

    public CityController(CityData city, Settings settings) {
        this.city = city;
        this.settings = settings;
    }

    public record Grid(int nx, int ny, double west, double south, double east, double north) {
    }

    public record City(Grid grid, List<CityData.Event> events, List<CityData.Locality> localities) {
    }

    @GetMapping("/city")
    City city() {
        Terrain t = city.terrain();
        return new City(new Grid(t.nx(), t.ny(), t.west(), t.south(), t.east(), t.north()), city.events(), city.localities());
    }

    /** Ground height in metres, float32 little-endian, row 0 = north. Used to shade the map. */
    @GetMapping(value = "/terrain", produces = MediaType.APPLICATION_OCTET_STREAM_VALUE)
    ResponseEntity<byte[]> terrain() {
        float[] z = city.terrain().elevation();
        ByteBuffer b = ByteBuffer.allocate(z.length * 4).order(ByteOrder.LITTLE_ENDIAN);
        b.asFloatBuffer().put(z);
        return ResponseEntity.ok().cacheControl(DAY).body(b.array());
    }

    @GetMapping(value = "/layers/{name}", produces = "application/geo+json")
    ResponseEntity<Resource> layer(@PathVariable String name) {
        if (!LAYERS.contains(name)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown layer");
        }
        return ResponseEntity.ok().cacheControl(DAY).body(new FileSystemResource(settings.file(name + ".geojson")));
    }

    @GetMapping(value = {"/facilities", "/evidence"}, produces = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<Resource> file(jakarta.servlet.http.HttpServletRequest request) {
        String name = request.getRequestURI().endsWith("evidence") ? "evidence.json" : "facilities.json";
        return ResponseEntity.ok().body(new FileSystemResource(settings.file(name)));
    }
}
