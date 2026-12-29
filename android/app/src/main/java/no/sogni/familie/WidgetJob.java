package no.sogni.familie;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.util.Log;

// Henter ny kalender når telefonen har nett, og tegner widgetene på nytt.
public class WidgetJob extends JobService {
    private static final int ID = 4101;

    static void schedule(Context c, long delayMs) {
        if (WidgetData.token(c) == null || !WidgetBase.any(c)) return;
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        Log.i("SOGNI", "kalender: henter om " + delayMs + " ms");
        try {
            js.schedule(new JobInfo.Builder(ID, new ComponentName(c, WidgetJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setMinimumLatency(delayMs)
                .setOverrideDeadline(delayMs + 20 * 60000L)
                .setBackoffCriteria(60000L, JobInfo.BACKOFF_POLICY_EXPONENTIAL)
                .build());
        } catch (RuntimeException ignored) { }
    }

    @Override
    public boolean onStartJob(final JobParameters p) {
        new Thread(new Runnable() {
            @Override public void run() {
                boolean ok = WidgetData.fetch(getApplicationContext());
                Log.i("SOGNI", "kalender: hentet " + ok);
                try { WidgetBase.drawAll(getApplicationContext()); } catch (RuntimeException ignored) { }
                jobFinished(p, !ok);
            }
        }, "sogni-widget").start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters p) { return true; }
}
