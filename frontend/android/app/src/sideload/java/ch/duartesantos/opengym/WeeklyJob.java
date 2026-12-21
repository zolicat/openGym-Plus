package ch.duartesantos.opengym;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.os.PersistableBundle;

/** Only one network job at a time. Connectivity waits do not consume generation attempts. */
public final class WeeklyJob extends JobService {
    private static final int ID = 46_271;
    private Thread worker;

    static void cancel(Context ctx) {
        ctx.getSystemService(JobScheduler.class).cancel(ID);
    }

    static void enqueue(Context ctx, String issue) {
        JobScheduler jobs = ctx.getSystemService(JobScheduler.class);
        JobInfo pending = jobs.getPendingJob(ID);
        // Leave an existing job and its exponential retry delay intact.
        if (pending != null && issue.equals(pending.getExtras().getString("issue"))) return;
        PersistableBundle args = new PersistableBundle();
        args.putString("issue", issue);
        jobs.schedule(new JobInfo.Builder(ID, new ComponentName(ctx, WeeklyJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setBackoffCriteria(30 * 60_000L, JobInfo.BACKOFF_POLICY_EXPONENTIAL)
                .setPersisted(true)
                .setExtras(args)
                .build());
    }

    static int attempts(SharedPreferences prefs, String issue) {
        return issue.equals(prefs.getString("attemptIssue", null)) ? prefs.getInt("attempts", 0) : 0;
    }

    @Override
    public boolean onStartJob(JobParameters params) {
        Context ctx = getApplicationContext();
        String issue = params.getExtras().getString("issue");
        worker = new Thread(() -> {
            boolean retry = false;
            try {
                SharedPreferences prefs = WeeklySchedule.prefs(ctx);
                int count = attempts(prefs, issue);
                WeeklySchedule schedule = WeeklySchedule.now();
                if (schedule.canRun(prefs.getString("first", null), issue, count)
                        && WeeklyBridge.headline(ctx, issue) == null && !Thread.currentThread().isInterrupted()) {
                    prefs.edit().putString("attemptIssue", issue).putInt("attempts", count + 1).apply();
                    retry = count + 1 < WeeklySchedule.MAX_ATTEMPTS;
                    if (WeeklyBridge.generate(ctx, issue)) {
                        retry = false;
                        WeeklyReceiver.ready(ctx, issue);
                    }
                }
            } catch (Exception ignored) {
                // Keep the bounded retry decision. Never log provider requests or credentials.
            } finally {
                boolean reschedule = retry && WeeklySchedule.enabled(ctx);
                Thread task = Thread.currentThread();
                new Handler(Looper.getMainLooper()).post(() -> {
                    if (worker != task) return;
                    worker = null;
                    jobFinished(params, reschedule);
                });
            }
        }, "weekly-research");
        worker.start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        if (worker != null) worker.interrupt();
        worker = null;
        return WeeklySchedule.enabled(this);
    }
}
