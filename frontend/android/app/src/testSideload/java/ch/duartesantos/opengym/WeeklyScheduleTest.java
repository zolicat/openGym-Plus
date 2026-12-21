package ch.duartesantos.opengym;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.time.ZonedDateTime;
import java.util.TimeZone;
import org.junit.Test;

public class WeeklyScheduleTest {
    private static final String SHANGHAI = "Asia/Shanghai";
    private static final String NEW_YORK = "America/New_York";

    private static long at(String time, String zone) {
        return ZonedDateTime.parse(time + "[" + zone + "]").toInstant().toEpochMilli();
    }

    private static WeeklySchedule shanghai(String local) {
        return new WeeklySchedule(at(local + "+08:00", SHANGHAI), TimeZone.getTimeZone(SHANGHAI));
    }

    @Test public void preparationNeverUnlocksTheFutureIssue() {
        WeeklySchedule before = shanghai("2026-12-27T16:29:59");
        assertEquals("2026-12-20", before.current);
        assertEquals("2026-12-27", before.next);
        assertEquals(before.current, before.work);
        assertFalse(before.preparing);
        assertEquals(at("2026-12-27T16:30+08:00", SHANGHAI), before.prepareAt);
        WeeklySchedule preparing = shanghai("2026-12-27T16:30");
        assertTrue(preparing.preparing);
        assertEquals(before.current, preparing.current);
        assertEquals(before.next, preparing.work);
        assertFalse(preparing.shouldPost("2026-12-27", ""));
        assertEquals(before.current, shanghai("2026-12-27T17:59:59").current);
    }

    @Test public void publicationRollsAcrossYearBoundaryAndDeduplicates() {
        WeeklySchedule release = shanghai("2026-12-27T18:00");
        assertEquals("2026-12-27", release.current);
        assertEquals("2027-01-03", release.next);
        assertEquals(release.current, release.work);
        assertEquals(at("2027-01-03T18:00+08:00", SHANGHAI), release.publishAt);
        assertTrue(release.shouldPost(release.current, ""));
        assertFalse(release.shouldPost(release.current, release.current));
        assertFalse(release.shouldPost(release.current, release.next));
        assertFalse(release.shouldPost(release.next, ""));
        assertFalse(release.shouldPost(null, ""));
        assertTrue(shanghai("2026-12-28T06:00").shouldPost(release.current, "2026-12-20"));
    }

    @Test public void staleJobsAndExcessRetriesAreRejected() {
        WeeklySchedule now = shanghai("2026-12-29T12:00");
        assertFalse(now.canRun(null, now.work, 0));
        assertFalse(now.canRun(now.next, now.work, 0));
        assertFalse(now.canRun("2026-12-20", "2026-12-20", 0));
        assertTrue(now.canRun(now.current, now.current, 3));
        assertFalse(now.canRun(now.current, now.current, 4));
        assertFalse(shanghai("2027-01-03T16:30").canRun(now.current, now.current, 0));
    }

    @Test public void localTimeSurvivesBothDaylightSavingChanges() {
        TimeZone zone = TimeZone.getTimeZone(NEW_YORK);
        long spring = at("2026-03-01T18:00-05:00", NEW_YORK);
        long fall = at("2026-10-25T18:00-04:00", NEW_YORK);
        assertEquals(167 * 3_600_000L, new WeeklySchedule(spring, zone).publishAt - spring);
        assertEquals(169 * 3_600_000L, new WeeklySchedule(fall, zone).publishAt - fall);
    }

    @Test public void aTimeZoneChangeRecomputesFromTheSameInstant() {
        long instant = at("2026-12-27T18:01+08:00", SHANGHAI);
        WeeklySchedule east = new WeeklySchedule(instant, TimeZone.getTimeZone(SHANGHAI));
        WeeklySchedule west = new WeeklySchedule(instant, TimeZone.getTimeZone(NEW_YORK));
        assertEquals("2026-12-27", east.current);
        assertEquals("2026-12-20", west.current);
        assertEquals(east.current, west.next);
    }
}
