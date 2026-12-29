package no.sogni.familie;

import android.content.Context;
import android.net.Uri;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

// Nøkkelen og siste kopi av kalenderen. Ligger i noBackupFilesDir, så de aldri kopieres til en annen telefon.
// Nøkkelen kan bare lese kalenderen, og slutter å virke når widgeten slås av i appen.
final class WidgetData {
    private WidgetData() { }

    private static File file(Context c, String n) { return new File(c.getNoBackupFilesDir(), n); }

    private static byte[] all(InputStream in) throws java.io.IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[8192];
        int n;
        while ((n = in.read(b)) > 0) {
            o.write(b, 0, n);
            if (o.size() > 2000000) throw new java.io.IOException("for stort svar");
        }
        return o.toByteArray();
    }

    private static synchronized String read(Context c, String n) {
        try (FileInputStream in = new FileInputStream(file(c, n))) {
            return new String(all(in), StandardCharsets.UTF_8);
        } catch (java.io.IOException e) { return null; }
    }

    private static synchronized void write(Context c, String n, String s) {
        File tmp = file(c, n + ".ny");
        try (FileOutputStream o = new FileOutputStream(tmp)) {
            o.write(s.getBytes(StandardCharsets.UTF_8));
        } catch (java.io.IOException e) { return; }
        if (!tmp.renameTo(file(c, n))) tmp.delete();
    }

    static String token(Context c) { return read(c, "widget-token"); }

    static boolean validToken(String t) { return t != null && t.matches("[A-Za-z0-9_-]{32,64}"); }

    static void setToken(Context c, String t) {
        if (t.equals(token(c))) return;
        file(c, "widget-data").delete();
        write(c, "widget-token", t);
    }

    static JSONObject data(Context c) {
        String s = read(c, "widget-data");
        if (s == null) return null;
        try { return new JSONObject(s); } catch (org.json.JSONException e) { return null; }
    }

    static Uri url(Context c, String query) {
        return Uri.parse("https://" + c.getString(R.string.hostName) + "/?kilde=android&app=" + BuildConfig.VERSION_CODE + "&" + query);
    }

    // Henter kalenderen. Returnerer false hvis det bør prøves igjen senere.
    static boolean fetch(Context c) {
        String t = token(c);
        if (t == null) return true;
        HttpURLConnection h = null;
        try {
            h = (HttpURLConnection) new URL("https://" + c.getString(R.string.hostName) + "/api/widget").openConnection();
            h.setConnectTimeout(15000);
            h.setReadTimeout(20000);
            h.setInstanceFollowRedirects(false);
            h.setUseCaches(false);
            h.setRequestProperty("Authorization", "Bearer " + t);
            int k = h.getResponseCode();
            if (!t.equals(token(c))) return false; // ny nøkkel mens vi ventet
            if (k == 200) {
                String s;
                try (InputStream in = h.getInputStream()) { s = new String(all(in), StandardCharsets.UTF_8); }
                if (!new JSONObject(s).has("days")) return false;
                write(c, "widget-data", s);
                return true;
            }
            // Bare vårt eget «gone»-svar betyr at den er slått av. En vanlig 404 kan være en feil hos oss.
            if (k == 404) {
                InputStream in = h.getErrorStream();
                if (in != null && new String(all(in), StandardCharsets.UTF_8).contains("\"gone\"")) {
                    file(c, "widget-token").delete();
                    file(c, "widget-data").delete();
                    return true;
                }
            }
            return false;
        } catch (Exception e) {
            return false;
        } finally {
            if (h != null) h.disconnect();
        }
    }
}
