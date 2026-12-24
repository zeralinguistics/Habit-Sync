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
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONObject;

/** Lets the web app draw the home-screen widgets: it asks which widgets exist and how big they are, then sends one picture for each. */
@CapacitorPlugin(name = "HabitWidget", permissions = {
    @Permission(alias = "move", strings = { StepsLive.MOVE }),
    @Permission(alias = "steps", strings = { StepsLive.READ, StepsLive.BACK })
})
public class HabitWidgetPlugin extends Plugin {
    private static java.lang.ref.WeakReference<HabitWidgetPlugin> open = new java.lang.ref.WeakReference<>(null);

    @Override
    public void load() {
        open = new java.lang.ref.WeakReference<>(this);
        StepsService.start(getContext());
    }

    /** New steps while the app is open: the page asks for them with steps(). */
    static void moved() {
        try {
            HabitWidgetPlugin p = open.get();
            if (p != null) p.notifyListeners("steps", new JSObject());
        } catch (Throwable t) {
            // the page is gone
        }
    }

    /** The totals since midnight that were counted here, with how they stood through the night, and the screen log of the last nights. */
    @PluginMethod
    public void steps(PluginCall call) {
        JSObject r = new JSObject();
        r.put("days", WidgetData.sp(getContext()).getString(StepsLive.RAW, "{}"));
        r.put("screen", WidgetData.sp(getContext()).getString(StepsService.SCREEN, "[]"));
        call.resolve(r);
    }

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
            // whether the phone counts steps by itself
            r.put("steps", StepsLive.state(ctx));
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
                e.putInt("dayStart", call.getInt("dayStart", 5));
                String mv = call.getString("motion", "full");
                e.putString("motion", mv == null ? "full" : mv);
                e.remove("frames");
                String steps = call.getString("steps");
                if (steps != null) StepsLive.fromApp(ctx, steps);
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

    /** {on}: live steps on or off. Turning them on asks Android for what is still missing: the step counter first, then Health Connect in the background. */
    @PluginMethod
    public void allowSteps(PluginCall call) {
        try {
            boolean on = call.getBoolean("on", true);
            WidgetData.sp(getContext()).edit().putBoolean(StepsLive.ON, on).apply();
            if (!on) StepsService.stop(getContext());
            if (on && StepsLive.sensor(getContext()) && !StepsLive.mayListen(getContext())) requestPermissionForAlias("move", call, "moveAsked");
            else if (on) moveAsked(call);
            else stepsAsked(call);
        } catch (Throwable t) {
            call.reject(String.valueOf(t));
        }
    }

    @PermissionCallback
    private void moveAsked(PluginCall call) {
        if (call == null) return;
        StepsService.start(getContext());
        if (StepsLive.health(getContext()) == 0) requestPermissionForAlias("steps", call, "stepsAsked");
        else stepsAsked(call);
    }

    @PermissionCallback
    private void stepsAsked(PluginCall call) {
        if (call == null) return;
        Context ctx = getContext();
        JSObject r = new JSObject();
        r.put("steps", StepsLive.state(ctx));
        try {
            boolean out = WidgetData.ids(ctx, AppWidgetManager.getInstance(ctx), WidgetData.KIND_STEPS).length > 0;
            StepsLive.arm(ctx, out && "on".equals(StepsLive.state(ctx)));
            StepsLive.refresh(ctx.getApplicationContext(), () -> {});
        } catch (Throwable t) {
            // the widget's own refresh picks it up
        }
        call.resolve(r);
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
            r.put("go", WidgetData.takeGo(getContext()));
            call.resolve(r);
        } catch (Throwable t) {
            call.reject(String.valueOf(t));
        }
    }
}
