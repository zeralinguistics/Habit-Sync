package app.habitsync.hunter;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.util.Base64;
import androidx.core.content.pm.ShortcutManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import org.json.JSONObject;

/** Lets the web app draw the home-screen widgets: it asks which widgets exist and how big they are, then sends one picture for each. */
@CapacitorPlugin(name = "HabitWidget")
public class HabitWidgetPlugin extends Plugin {

    /** Which widgets are on the home screen, with their size in dp, so the pictures fit exactly. */
    @PluginMethod
    public void sizes(PluginCall call) {
        try {
            Context ctx = getContext();
            AppWidgetManager m = AppWidgetManager.getInstance(ctx);
            JSArray list = new JSArray();
            String[] kinds = {WidgetData.KIND_STREAK, WidgetData.KIND_WEEK, WidgetData.KIND_TODAY};
            for (String kind : kinds) {
                for (int id : WidgetData.ids(ctx, m, kind)) {
                    int[] s = WidgetData.sizeOf(m, id, kind);
                    JSObject o = new JSObject();
                    o.put("id", id);
                    o.put("kind", kind);
                    o.put("w", s[0]);
                    o.put("h", s[1]);
                    list.put(o);
                }
            }
            JSObject r = new JSObject();
            r.put("widgets", list);
            android.util.DisplayMetrics dm = ctx.getResources().getDisplayMetrics();
            r.put("density", dm.density);
            // Android refuses a widget update whose pictures weigh more than 1.5 screens of pixels; keep each widget well under that
            r.put("budget", Math.min(10000000.0, 0.7 * 1.5 * 4.0 * dm.widthPixels * dm.heightPixels));
            call.resolve(r);
        } catch (Throwable t) {
            // a widget problem must never take the app down
            call.reject(String.valueOf(t));
        }
    }

    /** Stores one chunk of the loops (each picture is base64, PNG or WebP, for one widget, mood and frame). The last chunk carries
     *  `commit`: only then are the day, the mood timeline and the frame count applied, unused pictures removed and the widgets redrawn,
     *  so a push that is cut short never shows half a loop. */
    @PluginMethod
    public void update(PluginCall call) {
        try {
            Context ctx = getContext();
            JSArray images = call.getArray("images");
            if (images != null) {
                for (int i = 0; i < images.length(); i++) {
                    try {
                        JSONObject o = images.getJSONObject(i);
                        String mood = o.optString("mood", "calm");
                        int frame = o.optInt("frame", 0);
                        if (!WidgetData.validMood(mood) || frame < 0 || frame >= WidgetData.MAX_FRAMES) continue;
                        byte[] png = Base64.decode(o.getString("png"), Base64.DEFAULT);
                        File f = WidgetData.frameFile(ctx, o.getInt("id"), mood, frame);
                        // written beside the real file and moved into place, so a redraw never reads half a picture
                        File tmp = new File(f.getPath() + ".tmp");
                        try (FileOutputStream out = new FileOutputStream(tmp)) {
                            out.write(png);
                        }
                        if (!tmp.renameTo(f)) {
                            tmp.delete();
                        }
                    } catch (Exception ex) {
                        // one bad picture must not stop the others
                    }
                }
            }
            if (call.getBoolean("commit", false)) {
                int frames = Math.max(1, Math.min(WidgetData.MAX_FRAMES, call.getInt("frames", 1)));
                SharedPreferences.Editor e = WidgetData.sp(ctx).edit();
                e.putString("day", call.getString("day", ""));
                e.putInt("dayStart", call.getInt("dayStart", 3));
                e.putInt("frames", frames);
                String tl = call.getString("timeline", "[]");
                e.putString("timeline", tl == null ? "[]" : tl);
                String mood = call.getString("mood", "calm");
                e.putString("mood", WidgetData.validMood(mood) ? mood : "calm");
                e.apply();
                JSArray moods = call.getArray("moods");
                AppWidgetManager m = AppWidgetManager.getInstance(ctx);
                java.util.ArrayList<Integer> live = new java.util.ArrayList<>();
                for (String kind : new String[] {WidgetData.KIND_STREAK, WidgetData.KIND_WEEK, WidgetData.KIND_TODAY}) {
                    for (int id : WidgetData.ids(ctx, m, kind)) live.add(id);
                }
                int[] liveIds = new int[live.size()];
                for (int i = 0; i < liveIds.length; i++) liveIds[i] = live.get(i);
                if (moods != null) WidgetData.prune(ctx, moods, frames, liveIds);
                WidgetData.updateAll(ctx);
            }
            call.resolve();
        } catch (Throwable t) {
            call.reject(String.valueOf(t));
        }
    }

    /** Asks the launcher to pin a Habit Sync icon whose picture follows the mood (the launcher's own icon cannot change). */
    @PluginMethod
    public void pinIcon(PluginCall call) {
        try {
            Context ctx = getContext();
            JSObject r = new JSObject();
            boolean ok = ShortcutManagerCompat.isRequestPinShortcutSupported(ctx);
            if (ok) {
                ok = ShortcutManagerCompat.requestPinShortcut(ctx, WidgetData.shortcutFor(ctx, WidgetData.currentMood(WidgetData.sp(ctx))), null);
            }
            r.put("supported", ok);
            call.resolve(r);
        } catch (Throwable t) {
            call.reject(String.valueOf(t));
        }
    }

    /** Water poured from a widget while the app was closed. Returned once, then cleared. */
    @PluginMethod
    public void consume(PluginCall call) {
        try {
            int ml = WidgetData.takeWater(getContext());
            if (ml != 0) {
                WidgetData.updateAll(getContext());
            }
            JSObject r = new JSObject();
            r.put("water", ml);
            call.resolve(r);
        } catch (Throwable t) {
            call.reject(String.valueOf(t));
        }
    }
}
