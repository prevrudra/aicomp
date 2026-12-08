package com.monsoonshield.report;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Collections;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * Remembers who has voted on which report, so one person cannot take a hazard off the map alone. Addresses are never
 * stored: only a hash with a random salt is kept, in memory, and both are gone after a restart.
 */
@Component
class VoteLog {

    private static final int REMEMBERED = 50_000;

    private final byte[] salt = new byte[32];
    private final Set<String> votes = Collections.synchronizedSet(Collections.newSetFromMap(new LinkedHashMap<>() {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Boolean> eldest) {
            return size() > REMEMBERED;
        }
    }));

    VoteLog() {
        new SecureRandom().nextBytes(salt);
    }

    /** True the first time this visitor votes on this report. */
    boolean add(long reportId, String address) {
        return votes.add(hash(reportId, address));
    }

    private String hash(long reportId, String address) {
        try {
            MessageDigest sha = MessageDigest.getInstance("SHA-256");
            sha.update(salt);
            return HexFormat.of().formatHex(sha.digest((reportId + "|" + address).getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("Every Java runtime has SHA-256", e);
        }
    }
}
