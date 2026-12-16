package no.sogni.familie;

import android.content.Context;
import android.os.Build;
import java.io.PrintWriter;
import java.io.StringWriter;

public class Application extends android.app.Application {
  static final String PREFS = "sogni_krasj";

  @Override
  public void onCreate() {
      super.onCreate();
      // Lagre feilen hvis appen krasjer, så den kan vises neste gang appen åpnes.
      final Thread.UncaughtExceptionHandler prev = Thread.getDefaultUncaughtExceptionHandler();
      final Context ctx = getApplicationContext();
      Thread.setDefaultUncaughtExceptionHandler(new Thread.UncaughtExceptionHandler() {
          @Override
          public void uncaughtException(Thread t, Throwable e) {
              try {
                  StringWriter sw = new StringWriter();
                  e.printStackTrace(new PrintWriter(sw));
                  String info = "SOGNI " + BuildConfig.VERSION_NAME + " (" + BuildConfig.VERSION_CODE + ")\n"
                      + Build.MANUFACTURER + " " + Build.MODEL + ", Android " + Build.VERSION.RELEASE
                      + " (API " + Build.VERSION.SDK_INT + ")\nTråd: " + t.getName() + "\n\n" + sw;
                  if (info.length() > 12000) info = info.substring(0, 12000);
                  ctx.getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString("feil", info).commit();
              } catch (Throwable ignored) { }
              if (prev != null) prev.uncaughtException(t, e);
          }
      });
  }
}
