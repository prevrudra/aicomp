package com.monsoonshield.report;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** A hazard someone saw on the street. No names or phone numbers are collected. */
@Entity
@Table(name = "hazard_report")
public class HazardReport {

    public enum Kind { OPEN_CHAMBER, WATERLOGGING, BLOCKED_DRAIN, FALLEN_WIRE, FALLEN_TREE }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 24)
    private Kind kind;
    private double lat;
    private double lon;
    @Column(length = 280)
    private String note;
    @Column(nullable = false)
    private Instant createdAt;
    private int seen = 1;
    private int fixed;

    protected HazardReport() {
    }

    HazardReport(Kind kind, double lat, double lon, String note, Instant createdAt) {
        this.kind = kind;
        this.lat = lat;
        this.lon = lon;
        this.note = note;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public Kind getKind() { return kind; }
    public double getLat() { return lat; }
    public double getLon() { return lon; }
    public String getNote() { return note; }
    public Instant getCreatedAt() { return createdAt; }
    public int getSeen() { return seen; }
    public int getFixed() { return fixed; }
}
