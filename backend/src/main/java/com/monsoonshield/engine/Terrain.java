package com.monsoonshield.engine;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * The static 60 m model grid written by ai/pipeline/build.py. Row 0 is the northern edge.
 *
 * @param elevation     ground level, m
 * @param curveNumber   SCS runoff curve number at average wetness
 * @param drainCover    share of the design drain capacity available to the cell, 0-1
 * @param channelDepth  depth of a nallah running through the cell, m (0 = none)
 * @param roughness     Manning n
 * @param nearestChannel index of the nallah cell that local drains empty into, or -1
 * @param flags         bit 0 = permanent water, bit 1 = built-up, bit 2 = large river
 */
public record Terrain(int nx, int ny, double dx, double west, double south, double east, double north,
                      float[] elevation, float[] curveNumber, float[] drainCover, float[] channelDepth,
                      float[] roughness, int[] nearestChannel, byte[] flags) {

    public static Terrain load(Path file, int nx, int ny, double dx,
                               double west, double south, double east, double north) throws IOException {
        ByteBuffer buf = ByteBuffer.wrap(Files.readAllBytes(file)).order(ByteOrder.LITTLE_ENDIAN);
        int n = nx * ny;
        if (buf.remaining() != n * 25) {
            throw new IOException("terrain.bin has " + buf.remaining() + " bytes, expected " + n * 25);
        }
        float[][] layers = new float[5][n];
        for (float[] layer : layers) {
            buf.asFloatBuffer().get(layer);
            buf.position(buf.position() + n * 4);
        }
        int[] nearest = new int[n];
        buf.asIntBuffer().get(nearest);
        buf.position(buf.position() + n * 4);
        byte[] flags = new byte[n];
        buf.get(flags);
        return new Terrain(nx, ny, dx, west, south, east, north,
                layers[0], layers[1], layers[2], layers[3], layers[4], nearest, flags);
    }

    public int size() {
        return nx * ny;
    }

    public boolean isWater(int i) {
        return (flags[i] & 1) != 0;
    }

    public boolean isBuilt(int i) {
        return (flags[i] & 2) != 0;
    }

    /** Narmada, Gaur and Pariyat: far larger than city runoff, so water reaching them leaves the model. */
    public boolean isRiver(int i) {
        return (flags[i] & 4) != 0;
    }

    /** Street-level ground: not a lake, river or nallah, where standing water is expected. */
    public boolean isGround(int i) {
        return !isWater(i) && channelDepth[i] == 0;
    }

    public boolean contains(double lat, double lon) {
        return lat >= south && lat <= north && lon >= west && lon <= east;
    }

    public int column(double lon) {
        return (int) Math.floor((lon - west) / (east - west) * nx);
    }

    public int row(double lat) {
        return (int) Math.floor((north - lat) / (north - south) * ny);
    }
}
