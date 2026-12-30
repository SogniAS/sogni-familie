package no.sogni.familie;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Message;
import android.os.Messenger;
import android.os.RemoteException;
import android.os.SystemClock;
import android.provider.Settings;

/**
 * Usynlig side som slår på varsler for SOGNI. Viser Androids eget spørsmål. Har brukeren sagt nei før, slik at Android
 * ikke spør igjen, åpnes varselinnstillingene for SOGNI i stedet. Svaret sendes tilbake til Chrome.
 */
public class VarselActivity extends Activity {
    private Messenger svar;
    private boolean forklarFor, venter, borte, ferdig;
    private long spurt;

    @SuppressWarnings("deprecation")
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        svar = getIntent().getParcelableExtra("messenger");
        if (b != null) {
            venter = b.getBoolean("venter");
            borte = venter;
            forklarFor = b.getBoolean("forklarFor");
            spurt = b.getLong("spurt");
            return;
        }
        if (paa()) { avslutt(); return; }
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            forklarFor = shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS);
            spurt = SystemClock.elapsedRealtime();
            requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 1);
        } else {
            innstillinger();
        }
    }

    @Override
    public void onRequestPermissionsResult(int kode, String[] navn, int[] res) {
        if (paa() || res.length == 0) { avslutt(); return; }
        // Etter et endelig nei viser ikke Android spørsmålet igjen, så da må brukeren slå det på i innstillingene.
        // Vi husker neiet. Har vi ikke sett det selv, avslorer et svar med en gang at ingenting ble vist.
        boolean sporIgjen = shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS);
        boolean ikkeVist = !forklarFor && !sporIgjen
                && (minne().getBoolean("nei", false) || SystemClock.elapsedRealtime() - spurt < 700);
        minne().edit().putBoolean("nei", !sporIgjen).apply();
        if (ikkeVist) innstillinger(); else avslutt();
    }

    private void innstillinger() {
        venter = true;
        Intent i;
        if (Build.VERSION.SDK_INT >= 26) {
            i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
        } else {
            i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()));
        }
        try { startActivity(i); } catch (RuntimeException e) { avslutt(); }
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (venter) borte = true;
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (borte) avslutt(); // tilbake fra innstillingene
    }

    @Override
    protected void onSaveInstanceState(Bundle ut) {
        super.onSaveInstanceState(ut);
        ut.putBoolean("venter", venter);
        ut.putBoolean("forklarFor", forklarFor);
        ut.putLong("spurt", spurt);
    }

    private SharedPreferences minne() { return getSharedPreferences("varsel", MODE_PRIVATE); }

    private boolean paa() {
        NotificationManager m = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        return m != null && m.areNotificationsEnabled();
    }

    private void avslutt() {
        if (paa()) minne().edit().remove("nei").apply();
        if (!ferdig && svar != null) {
            Bundle d = new Bundle();
            d.putInt("permissionStatus", paa() ? DelegationService.PAA : DelegationService.SPOR);
            Message m = Message.obtain();
            m.setData(d);
            try { svar.send(m); } catch (RemoteException ignored) { }
        }
        ferdig = true;
        finish();
        overridePendingTransition(0, 0);
    }
}
