package no.sogni.familie;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.os.Bundle;
import android.util.DisplayMetrics;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONObject;

// Felles for de to widgetene. Innholdet tegnes som et bilde (WidgetRender), ett for lyst og ett for mørkt tema.
public abstract class WidgetBase extends AppWidgetProvider {
    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) draw(c, m, id, this instanceof MonthWidget);
        WidgetJob.schedule(c, 0);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) {
        draw(c, m, id, this instanceof MonthWidget);
    }

    static int[] ids(Context c, Class<?> k) { return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, k)); }

    static boolean any(Context c) { return ids(c, MonthWidget.class).length + ids(c, DayWidget.class).length > 0; }

    static void drawAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (int id : ids(c, MonthWidget.class)) draw(c, m, id, true);
        for (int id : ids(c, DayWidget.class)) draw(c, m, id, false);
    }

    private static void draw(Context c, AppWidgetManager m, int id, boolean month) {
        Bundle o = m.getAppWidgetOptions(id);
        boolean land = c.getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;
        int w = o.getInt(land ? AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH : AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
        int h = o.getInt(land ? AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT : AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
        if (w < 100) w = 340;
        if (h < 100) h = 380;

        // Android tillater bilder på til sammen 1,5 skjerm. To bilder på høyst 0,65 skjerm hver holder seg under.
        DisplayMetrics d = c.getResources().getDisplayMetrics();
        float px = d.density;
        double max = 0.65 * d.widthPixels * d.heightPixels, area = (double) w * h * px * px;
        if (area > max) px *= (float) Math.sqrt(max / area);

        boolean on = WidgetData.token(c) != null;
        JSONObject data = on ? WidgetData.data(c) : null;
        WidgetRender light = new WidgetRender(c, data, on, w, h, px, false), dark = new WidgetRender(c, data, on, w, h, px, true);
        Bitmap a = month ? light.month() : light.day(), b = month ? dark.month() : dark.day();

        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        v.setImageViewBitmap(R.id.lys, a);
        v.setImageViewBitmap(R.id.mork, b);
        v.setContentDescription(R.id.rot, light.spoken());
        v.setOnClickPendingIntent(R.id.rot, open(c, !on ? "widget=1" : month ? "kal=mnd" : "kal=idag"));
        v.setViewVisibility(R.id.ny, on ? View.VISIBLE : View.GONE);
        v.setOnClickPendingIntent(R.id.ny, open(c, "ny=1"));
        m.updateAppWidget(id, v);
    }

    private static PendingIntent open(Context c, String query) {
        Intent i = new Intent(Intent.ACTION_VIEW, WidgetData.url(c, query), c, LauncherActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
