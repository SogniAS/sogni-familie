package no.sogni.familie;

import android.app.PendingIntent;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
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
