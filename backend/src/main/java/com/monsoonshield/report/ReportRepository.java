package com.monsoonshield.report;

import java.time.Instant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface ReportRepository extends JpaRepository<HazardReport, Long> {

    /** A report leaves the map once this many people say it is fixed. */
    int FIXED_VOTES = 2;

    @Query("select r from HazardReport r where r.fixed < " + FIXED_VOTES + " and r.createdAt > :since order by r.createdAt desc limit 500")
    List<HazardReport> open(Instant since);

    @Modifying
    @Query("update HazardReport r set r.seen = r.seen + 1 where r.id = :id")
    int addSeen(long id);

    @Modifying
    @Query("update HazardReport r set r.fixed = r.fixed + 1 where r.id = :id")
    int addFixed(long id);
}
