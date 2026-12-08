package com.monsoonshield.data;

import com.monsoonshield.engine.Terrain;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import tools.jackson.databind.json.JsonMapper;

/** The read-only files in /data: terrain grid and the list of localities with past flood reports. */
public record CityData(Terrain terrain, List<Event> events, List<Locality> localities) {

    public record Event(String id, String date, String label, Double rainMm, String url) {
    }

    public record Locality(String id, String en, String hi, double lat, double lon, String basis, List<String> reports) {
    }

    private record Grid(int nx, int ny, double dx, double west, double south, double east, double north) {
    }

    private record Places(List<Event> events, List<Locality> localities) {
    }

    public static CityData load(Path dir) throws IOException {
        JsonMapper json = JsonMapper.builder().build();
        Grid g = json.readValue(Files.readString(dir.resolve("grid.json")), Grid.class);
        Places p = json.readValue(Files.readString(dir.resolve("localities.json")), Places.class);
        Terrain t = Terrain.load(dir.resolve("terrain.bin"), g.nx, g.ny, g.dx, g.west, g.south, g.east, g.north);
        return new CityData(t, p.events, p.localities);
    }
}
