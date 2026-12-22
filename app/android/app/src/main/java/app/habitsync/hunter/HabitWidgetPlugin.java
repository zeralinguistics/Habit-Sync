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
            for (String kind : WidgetData.KINDS) {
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
            // pictures that are already here do not have to be drawn or sent again
            JSArray have = new JSArray();
            for (String n : WidgetData.pictures(ctx)) have.put(n);
            r.put("have", have);
            call.resolve(r);
        } catch (Throwable t) {
            // a widget problem must never take the app down
            call.reject(String.valueOf(t));
        }
    }

    /** Stores one chunk of pictures (base64, WebP or PNG, each under a name that says what is on it). The last call carries `commit` and the scenes
     *  that use them: only then are the scenes, the day and the mood timeline applied, unused pictures removed and the widgets redrawn, so a push
     *  that is cut short changes nothing. */
    @PluginMethod
    public void update(PluginCall call) {
        try {
            Context ctx = getContext();
            JSArray images = call.getArray("images");
            if (images != null) {
                for (int i = 0; i < images.length(); i++) {
                    try {
                        JSONObject o = images.getJSONObject(i);
                        String name = o.getString("name");
                        if (WidgetData.validPic(name)) WidgetData.write(WidgetData.picFile(ctx, name), Base64.decode(o.getString("png"), Base64.DEFAULT));
                    } catch (Exception ex) {
                        // one bad picture must not stop the others
                    }
                }
            }
            if (call.getBoolean("commit", false)) {
                JSArray scenes = call.getArray("scenes");
                for (int i = 0; scenes != null && i < scenes.length(); i++) {
                    try {
                        JSONObject o = scenes.getJSONObject(i);
                        String mood = o.getString("mood");
                        if (WidgetData.validMood(mood)) WidgetData.write(WidgetData.sceneFile(ctx, o.getInt("id"), mood), o.getString("json").getBytes("UTF-8"));
                    } catch (Exception ex) {
                        // one bad scene must not stop the others
                    }
                }
                SharedPreferences.Editor e = WidgetData.sp(ctx).edit();
                e.putString("day", call.getString("day", ""));
                e.putInt("dayStart", call.getInt("dayStart", 3));
                e.remove("frames");
                String tl = call.getString("timeline", "[]");
                e.putString("timeline", tl == null ? "[]" : tl);
                String mood = call.getString("mood", "calm");
                e.putString("mood", WidgetData.validMood(mood) ? mood : "calm");
                e.apply();
                JSArray moods = call.getArray("moods");
                AppWidgetManager m = AppWidgetManager.getInstance(ctx);
                java.util.ArrayList<Integer> live = new java.util.ArrayList<>();
                for (String kind : WidgetData.KINDS) {
                    for (int id : WidgetData.ids(ctx, m, kind)) live.add(id);
                }
                int[] liveIds = new int[live.size()];
                for (int i = 0; i < liveIds.length; i++) liveIds[i] = live.get(i);
                if (moods != null) WidgetData.prune(ctx, moods, liveIds);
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
                WidgetData.applyWater(getContext());
            }
            JSObject r = new JSObject();
            r.put("water", ml);
            call.resolve(r);
        } catch (Throwable t) {
            call.reject(String.valueOf(t));
        }
    }
}
