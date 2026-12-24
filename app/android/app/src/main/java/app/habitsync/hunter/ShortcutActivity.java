package app.habitsync.hunter;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/**
 * 0.18: the target of the launcher shortcuts (res/xml/shortcuts.xml). It has no screen and keeps no task of its own: it queues what the shortcut
 * asked for (water like the widget's button, or the screen to open, which HabitWidget.consume hands to the web app once), brings the app forward
 * without restarting it, and is gone. Android starts shortcuts in a fresh task; doing that to MainActivity would reload the page and, from Recents,
 * repeat the water.
 */
public class ShortcutActivity extends Activity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try {
            String go = savedInstanceState == null && getIntent() != null ? getIntent().getStringExtra("go") : null;
            if ("water".equals(go)) WidgetData.addWater(this, 250);
            else if ("meal".equals(go) || "weigh".equals(go)) WidgetData.putGo(this, go);
            Intent open = new Intent(this, MainActivity.class);
            open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(open);
        } catch (Exception ignored) {
            // nothing queued; the app opens as usual from its icon
        }
        finish();
    }
}
