package no.sogni.familie;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

// Første skjerm når appen startes fra hjemskjermen. Har appen krasjet sist, vises feilen
// (så testeren kan ta skjermbilde eller sende den), ellers åpnes appen med en gang.
public class StartActivity extends Activity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        final SharedPreferences p = getSharedPreferences(Application.PREFS, MODE_PRIVATE);
        final String feil = p.getString("feil", null);
        if (feil == null) { open(); return; }

        int pad = (int) (16 * getResources().getDisplayMetrics().density);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.WHITE);
        root.setPadding(pad, pad * 2, pad, pad);

        TextView h = new TextView(this);
        h.setText("Appen krasjet sist. Ta et skjermbilde av denne siden, eller trykk «Send til SOGNI».");
        h.setTextColor(Color.BLACK);
        h.setTextSize(17);
        root.addView(h);

        ScrollView sv = new ScrollView(this);
        TextView t = new TextView(this);
        t.setText(feil);
        t.setTextColor(Color.DKGRAY);
        t.setTextSize(11);
        t.setTextIsSelectable(true);
        sv.addView(t);
        root.addView(sv, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));

        Button send = new Button(this);
        send.setText("Send til SOGNI");
        send.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                try {
                    ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("SOGNI-feil", feil));
                } catch (Throwable ignored) { }
                try {
                    Intent i = new Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:post@sogni.no"));
                    i.putExtra(Intent.EXTRA_SUBJECT, "SOGNI-appen krasjet");
                    i.putExtra(Intent.EXTRA_TEXT, feil);
                    startActivity(i);
                } catch (Throwable e) {
                    Toast.makeText(StartActivity.this, "Feilen er kopiert. Lim den inn i en melding til SOGNI.", Toast.LENGTH_LONG).show();
                }
            }
        });
        root.addView(send);

        Button go = new Button(this);
        go.setText("Prøv å åpne appen igjen");
        go.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                p.edit().remove("feil").commit();
                open();
            }
        });
        root.addView(go);
        setContentView(root);
    }

    private void open() {
        Intent i = new Intent(this, LauncherActivity.class);
        i.setAction(Intent.ACTION_MAIN);
        i.addCategory(Intent.CATEGORY_LAUNCHER);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(i);
        finish();
        overridePendingTransition(0, 0);
    }
}
