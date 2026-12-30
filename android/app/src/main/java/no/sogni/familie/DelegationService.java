package no.sogni.familie;

import android.app.ActivityManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.TextUtils;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.browser.trusted.TrustedWebActivityCallbackRemote;

/**
 * Chrome spør denne om appen har lov til å vise varsler.
 * Biblioteket (androidbrowserhelper) svarer «blokkert» for alltid etter ett nei, og da kan siden aldri spørre igjen
 * (GoogleChrome/android-browser-helper#646). Vi svarer «på» eller «spør», og lar VarselActivity ordne resten.
 */
public class DelegationService extends
        com.google.androidbrowserhelper.trusted.DelegationService {
    static final int PAA = 0, SPOR = 2;

    // Chrome er koblet hit så lenge SOGNI er åpen, og da er vi like viktige for Android som det som vises på skjermen.
    // Faller vi ned i bakgrunnen, har brukeren gått ut av appen, og kalenderen på hjemskjermen oppdateres.
    // Dette virker også når Android har lukket Chrome i mellomtiden, for da får vi ikke TAB_HIDDEN (LauncherActivity).
    private static final long HVERT = 3000;
    private final Handler hovedtraad = new Handler(Looper.getMainLooper());
    private boolean synlig;
    private final Runnable sjekk = new Runnable() {
        @Override public void run() {
            ActivityManager.RunningAppProcessInfo p = new ActivityManager.RunningAppProcessInfo();
            ActivityManager.getMyMemoryState(p);
            boolean naa = p.importance <= ActivityManager.RunningAppProcessInfo.IMPORTANCE_VISIBLE;
            if (synlig && !naa) WidgetJob.schedule(getApplicationContext(), 500);
            synlig = naa;
            hovedtraad.postDelayed(this, HVERT);
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        hovedtraad.postDelayed(sjekk, HVERT);
    }

    @Override
    public void onDestroy() {
        hovedtraad.removeCallbacks(sjekk);
        if (synlig) WidgetJob.schedule(getApplicationContext(), 500);
        super.onDestroy();
    }

    @Nullable
    @Override
    public Bundle onExtraCommand(@NonNull String commandName, @NonNull Bundle args,
            @Nullable TrustedWebActivityCallbackRemote callback) {
        String kanal = args.getString("notificationChannelName");
        if (!TextUtils.isEmpty(kanal)) {
            if ("checkNotificationPermission".equals(commandName)) {
                Bundle r = new Bundle();
                r.putInt("permissionStatus", onAreNotificationsEnabled(kanal) ? PAA : SPOR);
                r.putBoolean("success", true);
                return r;
            }
            if ("getNotificationPermissionRequestPendingIntent".equals(commandName)) {
                // Må kunne endres: Chrome legger til en «messenger» som svaret skal sendes til.
                int flagg = PendingIntent.FLAG_UPDATE_CURRENT
                        | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                Bundle r = new Bundle();
                r.putParcelable("notificationPermissionRequestPendingIntent",
                        PendingIntent.getActivity(getApplicationContext(), 0,
                                new Intent(getApplicationContext(), VarselActivity.class), flagg));
                r.putBoolean("success", true);
                return r;
            }
        }
        return super.onExtraCommand(commandName, args, callback);
    }
}
