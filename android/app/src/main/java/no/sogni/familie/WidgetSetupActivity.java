package no.sogni.familie;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

// Åpnes fra SOGNI (Hjem → Kalender på hjemskjermen) med en lesenøkkel: sogni-widget://koble?t=…
// Nøkkelen lagres først når brukeren trykker på en av knappene, så en nettside ikke kan koble til noe i det skjulte.
public class WidgetSetupActivity extends Activity {
    private LinearLayout root;
    private boolean dark;
    private String token;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Uri u = getIntent().getData();
        token = u != null && u.isHierarchical() ? u.getQueryParameter("t") : null;
        if (!WidgetData.validToken(token)) { finish(); return; }
        dark = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;

        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(20), dp(24), dp(20), dp(24));
        ScrollView sv = new ScrollView(this);
        sv.setBackgroundColor(Color.parseColor(dark ? "#1e1411" : "#fdfaf6"));
        sv.addView(root);
        sv.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets i) {
                v.setPadding(i.getSystemWindowInsetLeft(), i.getSystemWindowInsetTop(), i.getSystemWindowInsetRight(), i.getSystemWindowInsetBottom());
                return i;
            }
        });
        setContentView(sv);
        if (Build.VERSION.SDK_INT >= 26 && !dark) {
            sv.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }

        label("Kalender på hjemskjermen", 30, "#682638", "#c6d5e4", Typeface.createFromAsset(getAssets(), "fonts/CormorantGaramond-SemiBold.ttf"));
        if (WidgetBase.any(this)) {
            label("Du har allerede SOGNI på hjemskjermen.", 16, "#34211b", "#f3eae2", null);
            button("Koble den til familiens kalender", new Runnable() {
                @Override public void run() { save(); done("Kalenderen er koblet til"); }
            });
            label("Eller legg ut en til:", 16, "#34211b", "#f3eae2", null);
        } else {
            label("Velg hva du vil se. Du kan legge ut begge.", 16, "#34211b", "#f3eae2", null);
        }
        choice("Måneden", R.drawable.widget_maned, MonthWidget.class);
        choice("Dagen i dag", R.drawable.widget_dag, DayWidget.class);
    }

    // Går brukeren videre til noe annet, lukkes siden, så den ikke ligger igjen oppå SOGNI.
    @Override
    protected void onStop() {
        super.onStop();
        if (!isChangingConfigurations()) finish();
    }

    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }

    private void label(String s, int size, String light, String night, Typeface t) {
        TextView v = new TextView(this);
        v.setText(s);
        v.setTextSize(size);
        v.setTextColor(Color.parseColor(dark ? night : light));
        if (t != null) v.setTypeface(t);
        v.setPadding(0, 0, 0, dp(12));
        root.addView(v);
    }

    private void button(String s, final Runnable r) {
        Button b = new Button(this);
        b.setText(s);
        b.setAllCaps(false);
        b.setTextSize(16);
        b.setTextColor(Color.parseColor(dark ? "#34211b" : "#ffffff"));
        GradientDrawable g = new GradientDrawable();
        g.setColor(Color.parseColor(dark ? "#a4bcd4" : "#682638"));
        g.setCornerRadius(dp(14));
        b.setBackground(g);
        b.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { r.run(); } });
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(52));
        p.bottomMargin = dp(24);
        root.addView(b, p);
    }

    private void choice(String name, int img, final Class<?> k) {
        ImageView i = new ImageView(this);
        i.setImageResource(img);
        i.setAdjustViewBounds(true);
        i.setContentDescription("Eksempel: " + name);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(dp(200), LinearLayout.LayoutParams.WRAP_CONTENT);
        p.gravity = Gravity.CENTER_HORIZONTAL;
        p.bottomMargin = dp(12);
        root.addView(i, p);
        button("Legg ut «" + name + "»", new Runnable() { @Override public void run() { save(); pin(k); } });
    }

    private void save() {
        WidgetData.setToken(this, token);
        WidgetBase.drawAll(this);
        WidgetJob.schedule(this, 0);
    }

    private void pin(Class<?> k) {
        AppWidgetManager m = AppWidgetManager.getInstance(this);
        if (Build.VERSION.SDK_INT >= 26 && m.isRequestPinAppWidgetSupported()
            && m.requestPinAppWidget(new ComponentName(this, k), null, null)) return;
        done("Hold fingeren på hjemskjermen, velg Widgeter og finn SOGNI.");
    }

    private void done(String s) {
        Toast.makeText(this, s, Toast.LENGTH_LONG).show();
        finish();
    }
}
