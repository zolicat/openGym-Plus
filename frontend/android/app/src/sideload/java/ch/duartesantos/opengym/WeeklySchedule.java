package ch.duartesantos.opengym;

import android.content.Context;
import android.content.SharedPreferences;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;
import java.util.TimeZone;

/** Issue identifiers are local publication dates, even when the job runs before publication. */
final class WeeklySchedule {
    static final int MAX_ATTEMPTS = 4;
    final String current, next, work;
    final long publishAt, prepareAt;
    final boolean preparing;

    WeeklySchedule(long now, TimeZone zone) {
        Calendar day = Calendar.getInstance(zone, Locale.US);
        day.setTimeInMillis(now);
        day.add(Calendar.DAY_OF_MONTH, Calendar.SUNDAY - day.get(Calendar.DAY_OF_WEEK));
        day.set(Calendar.HOUR_OF_DAY, 18);
        day.set(Calendar.MINUTE, 0);
        day.set(Calendar.SECOND, 0);
        day.set(Calendar.MILLISECOND, 0);
        if (day.getTimeInMillis() > now) day.add(Calendar.DAY_OF_MONTH, -7);
        SimpleDateFormat date = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        date.setTimeZone(zone);
        current = date.format(day.getTime());
        // Move by calendar days rather than 168 hours across daylight saving changes.
        day.add(Calendar.DAY_OF_MONTH, 7);
        next = date.format(day.getTime());
        publishAt = day.getTimeInMillis();
        day.set(Calendar.HOUR_OF_DAY, 16);
        day.set(Calendar.MINUTE, 30);
        prepareAt = day.getTimeInMillis();
        preparing = now >= prepareAt;
        work = preparing ? next : current;
    }

    static WeeklySchedule now() { return new WeeklySchedule(System.currentTimeMillis(), TimeZone.getDefault()); }
    static String currentIssue() { return now().current; }
    static String nextIssue() { return now().next; }
    static long nextAt() { return now().publishAt; }

    static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences("weekly-schedule", Context.MODE_PRIVATE);
    }

    static boolean enabled(Context ctx) { return prefs(ctx).contains("first"); }

    boolean shouldPost(String first, String last) {
        return !preparing && first != null && current.compareTo(first) >= 0 && current.compareTo(last) > 0;
    }

    boolean canRun(String first, String issue, int attempts) {
        return work.equals(issue) && first != null && issue.compareTo(first) >= 0 && attempts < MAX_ATTEMPTS;
    }
}
