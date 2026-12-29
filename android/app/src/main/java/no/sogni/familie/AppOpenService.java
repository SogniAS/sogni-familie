package no.sogni.familie;

import android.app.Service;
import android.content.Intent;
import android.os.Binder;
import android.os.IBinder;

// Chrome er koblet til denne så lenge SOGNI vises. Den gjør ingenting selv, men når brukeren går ut av appen og Chrome
// kobler fra, oppdateres kalenderen på hjemskjermen. Uten denne kan Android fryse appen,
// og da kommer ikke TAB_HIDDEN fram. DelegationService gjør samme nytte, men bare når nettleseren har bekreftet appen.
public class AppOpenService extends Service {
    @Override
    public IBinder onBind(Intent i) { return new Binder(); }

    @Override
    public boolean onUnbind(Intent i) {
        WidgetJob.schedule(getApplicationContext(), 1500);
        return false;
    }
}
