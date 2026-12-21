package ch.duartesantos.opengym;

import android.annotation.SuppressLint;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.service.notification.StatusBarNotification;
import androidx.core.app.NotificationCompat;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;

/** Rebuild the two wall-clock alarms on boot, time changes, upgrade and app launch. */
public final class WeeklyReceiver extends BroadcastReceiver {
    static final String OPEN = "ch.duartesantos.opengym.WEEKLY_OPEN";
    static final String CHANNEL = "weekly-research";
    private static final int BULLETIN = 46_272, PREVIEW = 46_273;
    private static final int PREPARE = 1, PUBLISH = 2, EXACT = 3;
    private static final Executor QUEUE = Executors.newSingleThreadExecutor();

    @Override
    public void onReceive(Context context, Intent intent) {
        PendingResult pending = goAsync();
        Context ctx = context.getApplicationContext();
        QUEUE.execute(() -> {
            try { refresh(ctx); } finally { pending.finish(); }
        });
    }

    static void onLaunch(Context ctx) {
        QUEUE.execute(() -> refresh(ctx));
    }

    static synchronized void configure(Context ctx, boolean enabled) {
        SharedPreferences prefs = WeeklySchedule.prefs(ctx);
        if (enabled) {
            if (!prefs.contains("first")) prefs.edit().putString("first", WeeklySchedule.nextIssue()).apply();
            refresh(ctx);
        } else {
            prefs.edit().remove("first").apply();
            AlarmManager alarms = ctx.getSystemService(AlarmManager.class);
            for (int request : new int[]{PREPARE, PUBLISH, EXACT}) alarms.cancel(alarm(ctx, request));
            WeeklyJob.cancel(ctx);
            NotificationManager nm = ctx.getSystemService(NotificationManager.class);
            nm.cancel(BULLETIN);
            nm.cancel(PREVIEW);
        }
    }

    static boolean exact(Context ctx) {
        return Build.VERSION.SDK_INT < 31 || ctx.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }

    private static PendingIntent alarm(Context ctx, int request) {
        return PendingIntent.getBroadcast(ctx, request, new Intent(ctx, WeeklyReceiver.class), PendingIntent.FLAG_IMMUTABLE);
    }

    @SuppressLint("ScheduleExactAlarm")
    private static void plan(Context ctx, WeeklySchedule s) {
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        if (!s.preparing) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, s.prepareAt, alarm(ctx, PREPARE));
        else am.cancel(alarm(ctx, PREPARE));
        // Revoking exact-alarm access removes exact alarms and stops the app. Keep an inexact
        // backup even with access. A single issue marker deduplicates simultaneous broadcasts.
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, s.publishAt, alarm(ctx, PUBLISH));
        if (exact(ctx)) {
            try {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, s.publishAt, alarm(ctx, EXACT));
            } catch (SecurityException ignored) { /* permission changed */ }
        }
    }

    private static synchronized void refresh(Context ctx) {
        SharedPreferences prefs = WeeklySchedule.prefs(ctx);
        String first = prefs.getString("first", null);
        if (first == null) return;
        WeeklySchedule s = WeeklySchedule.now();
        plan(ctx, s);
        String headline = WeeklyBridge.headline(ctx, s.work);
        if (s.shouldPost(first, prefs.getString("sent", ""))) {
            publish(ctx, s.current, headline);
        }
        if (headline == null && s.canRun(first, s.work, WeeklyJob.attempts(prefs, s.work))) {
            WeeklyJob.enqueue(ctx, s.work);
        }
    }

    private static void publish(Context ctx, String issue, String headline) {
        if (post(ctx, issue, headline, false, false)) {
            WeeklySchedule.prefs(ctx).edit().putString("sent", issue).putBoolean("pending", headline == null).apply();
        }
    }

    static synchronized void ready(Context ctx, String issue) {
        WeeklySchedule s = WeeklySchedule.now();
        SharedPreferences prefs = WeeklySchedule.prefs(ctx);
        if (!WeeklySchedule.enabled(ctx) || !s.current.equals(issue)) return;
        String headline = WeeklyBridge.headline(ctx, issue);
        if (headline == null) return;
        String last = prefs.getString("sent", "");
        if (s.shouldPost(prefs.getString("first", null), last)) {
            publish(ctx, issue, headline);
        } else if (issue.equals(last) && prefs.getBoolean("pending", false)) {
            // Only update the placeholder if still visible. Respect a previous dismissal.
            for (StatusBarNotification n : ctx.getSystemService(NotificationManager.class).getActiveNotifications()) {
                if (n.getId() == BULLETIN) post(ctx, issue, headline, false, true);
            }
            prefs.edit().remove("pending").apply();
        }
    }

    static boolean notifications(Context ctx) {
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (!nm.areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT < 26) return true;
        NotificationChannel channel = nm.getNotificationChannel(CHANNEL);
        return channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    static boolean preview(Context ctx) {
        return post(ctx, WeeklySchedule.currentIssue(), "每周日 18:00，点此查看本周观点与往期。", true, false);
    }

    @SuppressLint("MissingPermission")
    private static boolean post(Context ctx, String issue, String headline, boolean preview, boolean silent) {
        if (!notifications(ctx)) return false;
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26) {
            nm.createNotificationChannel(new NotificationChannel(CHANNEL, "本周观点", NotificationManager.IMPORTANCE_DEFAULT));
        }
        int id = preview ? PREVIEW : BULLETIN;
        Intent open = new Intent(ctx, MainActivity.class).setAction(OPEN).putExtra("issue", issue)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(ctx, id, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String text = headline != null ? headline : "本期暂未就绪，点此查看进度和往期。";
        NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_dumbbell)
                .setContentTitle(preview ? "本周观点 · 通知预览" : "本周观点 · " + issue)
                .setContentText(text).setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                .setAutoCancel(true).setContentIntent(tap).setOnlyAlertOnce(silent);
        if (silent) builder.setSilent(true);
        try {
            nm.notify(id, builder.build());
            return true;
        } catch (SecurityException ignored) {
            return false;
        }
    }
}
