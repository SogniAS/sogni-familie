package no.sogni.familie;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.text.TextPaint;
import android.text.TextUtils;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.GregorianCalendar;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

// Tegner kalenderen i SOGNI-stil. Alle mål er i dp.
final class WidgetRender {
    private static final String[] MND = {"januar", "februar", "mars", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "desember"};
    private static final String[] DAG = {"mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lørdag", "søndag"};
    private static Typeface semi, bold, display;

    private final JSONObject days;
    private final boolean on, dark;
    private final float w, h, fs;
    private final Bitmap bmp;
    private final Canvas cv;
    private final TextPaint p = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
    private final int bg, surface, line, ink, head, muted, rose, accent, onAccent, card;
    private final Calendar now;

    WidgetRender(Context c, JSONObject data, boolean on, float w, float h, float px, boolean dark) {
        synchronized (WidgetRender.class) {
            if (display == null) {
                semi = Typeface.createFromAsset(c.getAssets(), "fonts/NunitoSans-SemiBold.ttf");
                bold = Typeface.createFromAsset(c.getAssets(), "fonts/NunitoSans-Bold.ttf");
                display = Typeface.createFromAsset(c.getAssets(), "fonts/CormorantGaramond-SemiBold.ttf");
            }
        }
        this.days = data == null ? null : data.optJSONObject("days");
        this.on = on;
        this.dark = dark;
        this.w = w;
        this.h = h;
        fs = Math.max(1f, Math.min(1.25f, c.getResources().getConfiguration().fontScale));
        bg = Color.parseColor(dark ? "#211b17" : "#f8f5f0");
        surface = Color.parseColor(dark ? "#2a231e" : "#fcfaf6");
        line = Color.parseColor(dark ? "#473b32" : "#e3d9cf");
        ink = Color.parseColor(dark ? "#ece2d7" : "#4a3c33");
        head = Color.parseColor(dark ? "#e2cfbd" : "#7e6a5a");
        muted = Color.parseColor(dark ? "#b9a593" : "#8a7666");
        rose = Color.parseColor(dark ? "#dc9d94" : "#b7766e");
        accent = Color.parseColor(dark ? "#c99aa0" : "#4c1f23");
        onAccent = Color.parseColor(dark ? "#2a1214" : "#ffffff");
        card = Color.parseColor(dark ? "#4c1f23" : "#4c1f23");
        bmp = Bitmap.createBitmap(Math.max(1, Math.round(w * px)), Math.max(1, Math.round(h * px)), Bitmap.Config.ARGB_8888);
        cv = new Canvas(bmp);
        cv.scale(px, px);
        now = new GregorianCalendar();
        box(0, 0, w, h, 24, bg);
    }

    // ---- hjelpere ----
    private void box(float x, float y, float x2, float y2, float r, int color) {
        p.setStyle(Paint.Style.FILL);
        p.setColor(color);
        cv.drawRoundRect(new RectF(x, y, x2, y2), r, r, p);
    }

    private float text(String s, float x, float base, float size, Typeface t, int color, Paint.Align al, float max, boolean dots) {
        p.setStyle(Paint.Style.FILL);
        p.setTypeface(t);
        p.setTextSize(size);
        p.setColor(color);
        p.setTextAlign(al);
        if (dots) s = TextUtils.ellipsize(s, p, max, TextUtils.TruncateAt.END).toString();
        cv.drawText(s, x, base, p);
        return p.measureText(s);
    }

    private void small(String s, float x, float base, int color) {
        p.setLetterSpacing(0.14f);
        text(s.toUpperCase(new Locale("nb", "NO")), x, base, 11, bold, color, Paint.Align.LEFT, w - x - 60, true);
        p.setLetterSpacing(0);
    }

    static String key(Calendar c) { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(c.getTimeInMillis())); }

    private static int dow(Calendar c) { return (c.get(Calendar.DAY_OF_WEEK) + 5) % 7; }

    private static int week(Calendar c) {
        Calendar k = (Calendar) c.clone();
        k.setFirstDayOfWeek(Calendar.MONDAY);
        k.setMinimalDaysInFirstWeek(4);
        return k.get(Calendar.WEEK_OF_YEAR);
    }

    private Calendar plus(Calendar c, int n) {
        Calendar k = (Calendar) c.clone();
        k.set(Calendar.HOUR_OF_DAY, 12);
        k.add(Calendar.DAY_OF_MONTH, n);
        return k;
    }

    private JSONObject day(Calendar c) { return days == null ? null : days.optJSONObject(key(c)); }

    private static JSONArray events(JSONObject d) {
        JSONArray a = d == null ? null : d.optJSONArray("e");
        return a == null ? new JSONArray() : a;
    }

    private int color(JSONObject e) {
        try { return Color.parseColor(e.optString("c", "#b7766e")); } catch (IllegalArgumentException x) { return rose; }
    }

    private static int alpha(int c, int a) { return Color.argb(a, Color.red(c), Color.green(c), Color.blue(c)); }

    private void header(String over, String title) {
        small(over, 18, 27, accent);
        text(title, 18, 55, 31, display, head, Paint.Align.LEFT, w - 90, true);
        if (!on) return;
        p.setStyle(Paint.Style.FILL);
        p.setColor(accent);
        cv.drawCircle(w - 36, 36, 20, p);
        p.setColor(onAccent);
        p.setStrokeWidth(2);
        p.setStrokeCap(Paint.Cap.ROUND);
        cv.drawLine(w - 43, 36, w - 29, 36, p);
        cv.drawLine(w - 36, 29, w - 36, 43, p);
    }

    // Vises før kalenderen er koblet til, og mens den hentes første gang.
    private boolean empty() {
        if (on && days != null) return false;
        String a = on ? "Henter kalenderen …" : "Trykk her for å koble til", b = on ? "Den kommer når telefonen har nett." : "familiens kalender";
        text(a, w / 2, h / 2 + 8, 17, bold, ink, Paint.Align.CENTER, w - 32, true);
        text(b, w / 2, h / 2 + 32, 15, semi, muted, Paint.Align.CENTER, w - 32, true);
        return true;
    }

    private static String cap(String s) { return s.substring(0, 1).toUpperCase(new Locale("nb", "NO")) + s.substring(1); }

    // ---- måneden ----
    Bitmap month() {
        int m = now.get(Calendar.MONTH);
        header(now.get(Calendar.YEAR) + " · uke " + week(now), cap(MND[m]));
        if (empty()) return bmp;
        Calendar first = (Calendar) now.clone();
        first.set(Calendar.DAY_OF_MONTH, 1);
        int lead = dow(first), n = now.getActualMaximum(Calendar.DAY_OF_MONTH), rows = (lead + n + 6) / 7;
        float x0 = 36, cw = (w - x0 - 10) / 7, top = 86, rh = (h - top - 10) / rows;
        text("uke", 23, 79, 11, semi, muted, Paint.Align.CENTER, 30, false);
        for (int i = 0; i < 7; i++) text("MTOTFLS".substring(i, i + 1), x0 + cw * i + cw / 2, 79, 12, bold, i == 6 ? rose : muted, Paint.Align.CENTER, cw, false);
        float ns = 14 * fs, cs = 10 * fs, ch = 15 * fs;
        String today = key(now);
        for (int r = 0; r < rows; r++) {
            float y = top + r * rh;
            p.setColor(line);
            p.setStrokeWidth(1);
            cv.drawLine(10, y, w - 10, y, p);
            text(String.valueOf(week(plus(first, r * 7 - lead))), 23, y + 6 + ns, 11, semi, muted, Paint.Align.CENTER, 30, false);
            for (int i = 0; i < 7; i++) {
                Calendar c = plus(first, r * 7 + i - lead);
                boolean out = c.get(Calendar.MONTH) != m, is = key(c).equals(today);
                JSONObject d = day(c);
                float x = x0 + cw * i, mid = x + cw / 2, base = y + 5 + ns;
                if (is) {
                    p.setStyle(Paint.Style.FILL);
                    p.setColor(accent);
                    cv.drawCircle(mid, base - ns * 0.36f, ns * 0.84f, p);
                }
                int col = is ? onAccent : i == 6 || (d != null && d.has("h")) ? rose : ink;
                text(String.valueOf(c.get(Calendar.DAY_OF_MONTH)), mid, base, ns, bold, out ? alpha(col, 90) : col, Paint.Align.CENTER, cw, false);
                if (out) continue;
                JSONArray ev = events(d);
                float ey = base + 7;
                int fit = (int) ((y + rh - ey) / (ch + 2)), k = ev.length();
                if (fit < 1) { // Lite plass: bare fargede prikker
                    int show = Math.min(3, k);
                    for (int j = 0; j < show; j++) {
                        p.setStyle(Paint.Style.FILL);
                        p.setColor(color(ev.optJSONObject(j)));
                        cv.drawCircle(mid + (j - (show - 1) / 2f) * 7, Math.min(ey + 1, y + rh - 4), 2.4f, p);
                    }
                    continue;
                }
                int show = k <= fit ? k : fit == 1 ? 1 : fit - 1;
                for (int j = 0; j < show; j++) {
                    JSONObject e = ev.optJSONObject(j);
                    int ec = color(e);
                    float cy = ey + j * (ch + 2);
                    cv.save();
                    cv.clipRect(x + 1, cy, x + cw - 1, cy + ch);
                    box(x + 1, cy, x + cw - 1, cy + ch, 3, alpha(ec, dark ? 85 : 62));
                    p.setColor(ec);
                    cv.drawRect(x + 1, cy, x + 4, cy + ch, p);
                    text(e.optString("n"), x + 6, cy + ch * 0.73f, cs, semi, ink, Paint.Align.LEFT, cw, false);
                    cv.restore();
                }
                if (k > show && fit > 1) text("+" + (k - show), mid, ey + show * (ch + 2) + ch * 0.73f, cs, bold, muted, Paint.Align.CENTER, cw, false);
            }
        }
        return bmp;
    }

    // ---- dagen i dag ----
    Bitmap day() {
        header(DAG[dow(now)] + " · uke " + week(now), now.get(Calendar.DAY_OF_MONTH) + ". " + MND[now.get(Calendar.MONTH)]);
        if (empty()) return bmp;
        JSONObject d = day(now);
        JSONArray ev = events(d);
        String din = d == null ? "" : d.optString("d"), hol = d == null ? "" : d.optString("h");
        float x = 14, r = w - 14, y = 72, ch = 44 * fs, bottom = h - 12;
        if (hol.length() > 0) {
            text(hol, 18, y + 8, 13, bold, rose, Paint.Align.LEFT, w - 36, true);
            y += 18;
        }
        float dh = din.length() > 0 ? 60 * fs : 0, rowMin = 30 * fs, label = 24;
        float left = bottom - y - (dh > 0 ? dh + 8 : 0);
        float next = left > ch + 8 + label + rowMin * 2 ? label + rowMin * 2 : 0;
        int k = ev.length(), fit = Math.max(1, (int) ((left - next) / (ch + 7)));
        if (k > fit) fit = Math.max(1, (int) ((left - next - 18) / (ch + 7)));
        int show = Math.min(k, fit);
        if (k == 0) {
            text("Ingen avtaler i dag", 18, y + 20, 16 * fs, semi, muted, Paint.Align.LEFT, w - 36, true);
            y += 36 * fs;
        }
        for (int j = 0; j < show; j++) {
            JSONObject e = ev.optJSONObject(j);
            int ec = color(e);
            box(x, y, r, y + ch, 13, line);
            cv.save();
            cv.clipRect(x, y, x + 9, y + ch);
            box(x, y, x + 60, y + ch, 13, ec);
            cv.restore();
            box(x + 4, y + 1, r - 1, y + ch - 1, 12, surface);
            float base = y + ch / 2 + 5.5f * fs, tx = x + 16, rx = r - 12;
            String t = e.optString("t"), who = e.optString("w");
            if (t.length() > 0) tx += text(t, tx, base, 15 * fs, bold, head, Paint.Align.LEFT, 80, false) + 10;
            if (who.length() > 0) {
                rx -= text(who, rx, base, 13 * fs, semi, ink, Paint.Align.RIGHT, w * 0.26f, true) + 10;
                p.setColor(ec);
                cv.drawCircle(rx, base - 4.5f * fs, 5, p);
                rx -= 12;
            }
            text(e.optString("n"), tx, base, 15 * fs, bold, ink, Paint.Align.LEFT, rx - tx, true);
            y += ch + 7;
        }
        if (k > show) {
            text("+ " + (k - show) + " til", 18, y + 9, 13, bold, muted, Paint.Align.LEFT, w - 36, true);
            y += 18;
        }
        if (dh > 0 && y + dh <= bottom + 1) {
            box(x, y, r, y + dh, 13, card);
            small("Middag i dag", x + 14, y + 20 * fs, Color.parseColor("#e6d5d2"));
            text(din, x + 14, y + 46 * fs, 24 * fs, display, Color.WHITE, Paint.Align.LEFT, r - x - 28, true);
            y += dh + 8;
        }
        if (bottom - y < label + rowMin) return bmp;
        small("De neste dagene", 18, y + 14, muted);
        y += label;
        int n = Math.min(6, (int) ((bottom - y) / (38 * fs)));
        if (n < 1) n = 1;
        float rh = Math.min(64 * fs, (bottom - y) / n);
        for (int i = 1; i <= n; i++, y += rh) {
            Calendar c = plus(now, i);
            JSONObject o = day(c);
            JSONArray e = events(o);
            p.setColor(line);
            p.setStrokeWidth(1);
            cv.drawLine(x, y, r, y, p);
            boolean two = e.length() > 1 && rh >= 42 * fs;
            float base = y + rh / 2 + 5 * fs, rx = r - 4, tx = x + 4 + 58 * fs;
            text(cap(DAG[dow(c)].substring(0, 3)) + " " + c.get(Calendar.DAY_OF_MONTH) + ".", x + 4, base, 14 * fs, bold, o != null && o.has("h") || dow(c) == 6 ? rose : head, Paint.Align.LEFT, 56 * fs, true);
            String mat = o == null ? "" : o.optString("d");
            if (mat.length() > 0) rx -= text(mat, rx, base, 13 * fs, semi, muted, Paint.Align.RIGHT, w * 0.3f, true) + 8;
            if (e.length() == 0) {
                String s = o != null && o.has("h") ? o.optString("h") : "Ingen avtaler";
                text(s, tx, base, 14 * fs, semi, muted, Paint.Align.LEFT, rx - tx, true);
                continue;
            }
            int lines = two ? 2 : 1;
            for (int j = 0; j < lines; j++) {
                JSONObject q = e.optJSONObject(j);
                float b = two ? base + (j == 0 ? -9.5f : 9.5f) * fs : base;
                p.setStyle(Paint.Style.FILL);
                p.setColor(color(q));
                cv.drawCircle(tx + 5, b - 5 * fs, 4.5f, p);
                String more = j == lines - 1 && e.length() > lines ? "  +" + (e.length() - lines) : "";
                float mw = more.length() > 0 ? 22 * fs : 0;
                float used = text((q.optString("t") + " " + q.optString("n")).trim(), tx + 15, b, 14 * fs, semi, ink, Paint.Align.LEFT, rx - tx - 15 - mw, true);
                if (mw > 0) text(more, tx + 15 + used, b, 13 * fs, bold, muted, Paint.Align.LEFT, mw, false);
            }
        }
        return bmp;
    }

    // Det skjermleseren leser opp
    String spoken() {
        if (!on) return "SOGNI-kalender. Trykk for å koble til.";
        StringBuilder s = new StringBuilder("SOGNI-kalender. I dag, " + DAG[dow(now)] + " " + now.get(Calendar.DAY_OF_MONTH) + ". " + MND[now.get(Calendar.MONTH)] + ": ");
        JSONObject d = day(now);
        JSONArray e = events(d);
        if (e.length() == 0) s.append("ingen avtaler. ");
        for (int i = 0; i < e.length(); i++) {
            JSONObject o = e.optJSONObject(i);
            s.append((o.optString("t") + " " + o.optString("n") + " " + o.optString("w")).trim()).append(". ");
        }
        if (d != null && d.has("d")) s.append("Middag: ").append(d.optString("d")).append(".");
        return s.toString();
    }
}
