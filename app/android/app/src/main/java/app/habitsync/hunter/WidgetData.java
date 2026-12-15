package app.habitsync.hunter;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import androidx.core.content.pm.ShortcutInfoCompat;
import androidx.core.content.pm.ShortcutManagerCompat;
import androidx.core.graphics.drawable.IconCompat;
import java.io.File;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

/** The home-screen widgets are short loops of pictures drawn by the web app at each widget's exact size, one loop for each mood of the day.
 *  This class stores them, picks the loop that matches the mood right now, and shows it (a ViewFlipper plays the loop). */
final class WidgetData {
    static final String PREFS = "habit_widget";
    static final String KIND_STREAK = "streak", KIND_WEEK = "week", KIND_TODAY = "today";

    private static final Object LOCK = new Object();

    private WidgetData() {}

    /** Adds water poured from a widget. The tap and the app both touch this number, so it is changed under one lock. */
    static void addWater(Context c, int ml) {
        synchronized (LOCK) {
            SharedPreferences p = sp(c);
            p.edit().putInt("pendingWater", p.getInt("pendingWater", 0) + ml).apply();
        }
    }

    /** Returns the queued water once and clears it. */
    static int takeWater(Context c) {
        synchronized (LOCK) {
            SharedPreferences p = sp(c);
            int ml = p.getInt("pendingWater", 0);
            if (ml != 0) {
                p.edit().putInt("pendingWater", 0).apply();
            }
            return ml;
        }
    }

    static SharedPreferences sp(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static final String[] MOODS = {"calm", "lit", "hungry", "lift", "thirsty", "risk", "cold", "sleep"};
    static final int MAX_FRAMES = 12;
    private static final Pattern FRAME_FILE = Pattern.compile("^widget_(\\d+)_([a-z]+)_(\\d+)\\.img$");
    private static final Pattern OLD_FILE = Pattern.compile("^widget_\\d+\\.png$");

    /** One picture of a loop: widget id, mood and frame number. */
    static File frameFile(Context c, int id, String mood, int frame) {
        return new File(c.getFilesDir(), "widget_" + id + "_" + mood + "_" + frame + ".img");
    }

    /** The single picture older versions stored: still shown until the first loop arrives. */
    static File imgFile(Context c, int id) {
        return new File(c.getFilesDir(), "widget_" + id + ".png");
    }

    static boolean validMood(String m) {
        if (m == null) return false;
        for (String k : MOODS) if (k.equals(m)) return true;
        return false;
    }

    /** The mood the timeline says it is right now: the last change that has already happened. */
    static String currentMood(SharedPreferences p) {
        String mood = p.getString("mood", "calm");
        try {
            JSONArray a = new JSONArray(p.getString("timeline", "[]"));
            long now = System.currentTimeMillis();
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                if (o.getLong("at") <= now + 2000 && validMood(o.optString("mood"))) mood = o.getString("mood");
            }
        } catch (Throwable t) {
            // a damaged timeline just means the last known mood
        }
        return validMood(mood) ? mood : "calm";
    }

    /** The pictures of one loop, in order. Empty when this mood has none yet. */
    static List<Bitmap> loadFrames(Context c, int id, String mood, int frames) {
        List<Bitmap> out = new ArrayList<>();
        for (int k = 0; k < Math.min(frames, MAX_FRAMES); k++) {
            File f = frameFile(c, id, mood, k);
            if (!f.exists()) return new ArrayList<>();
            Bitmap b = BitmapFactory.decodeFile(f.getPath());
            if (b == null) return new ArrayList<>();
            out.add(b);
        }
        return out;
    }

    /** After a push: removes pictures that no widget or mood needs any more. */
    static void prune(Context c, JSONArray moods, int frames, int[] liveIds) {
        File[] files = c.getFilesDir().listFiles();
        if (files == null) return;
        for (File f : files) {
            String n = f.getName();
            if (OLD_FILE.matcher(n).matches()) {
                f.delete();
                continue;
            }
            java.util.regex.Matcher m = FRAME_FILE.matcher(n);
            if (!m.matches()) continue;
            boolean keep = Integer.parseInt(m.group(3)) < frames;
            if (keep) {
                boolean mood = false, live = false;
                for (int i = 0; i < moods.length(); i++) if (m.group(2).equals(moods.optString(i))) mood = true;
                for (int id : liveIds) if (Integer.toString(id).equals(m.group(1))) live = true;
                keep = mood && live;
            }
            if (!keep) f.delete();
        }
    }

    /** A removed widget leaves nothing behind. */
    static void deleteFiles(Context c, int[] ids) {
        File[] files = c.getFilesDir().listFiles();
        if (files == null) return;
        for (int id : ids) {
            String a = "widget_" + id + "_", b = "widget_" + id + ".png";
            for (File f : files) if (f.getName().startsWith(a) || f.getName().equals(b)) f.delete();
        }
    }

    /** The next moment the picture has to change: a mood change from the timeline, or the day turning over. Inexact on purpose (no permission,
     *  little battery); the widget's own half-hour refresh catches anything the system delays. */
    static void scheduleNext(Context ctx) {
        try {
            SharedPreferences p = sp(ctx);
            long now = System.currentTimeMillis(), next = Long.MAX_VALUE;
            JSONArray a = new JSONArray(p.getString("timeline", "[]"));
            for (int i = 0; i < a.length(); i++) {
                long at = a.getJSONObject(i).getLong("at");
                if (at > now + 1000 && at < next) next = at;
            }
            Calendar c = Calendar.getInstance();
            c.set(Calendar.HOUR_OF_DAY, p.getInt("dayStart", 3));
            c.set(Calendar.MINUTE, 0);
            c.set(Calendar.SECOND, 30);
            c.set(Calendar.MILLISECOND, 0);
            if (c.getTimeInMillis() <= now) c.add(Calendar.DAY_OF_MONTH, 1);
            if (c.getTimeInMillis() < next) next = c.getTimeInMillis();
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            PendingIntent pi = PendingIntent.getBroadcast(ctx, 11, new Intent(ctx, MoodReceiver.class).setAction(MoodReceiver.ACTION),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            am.setAndAllowWhileIdle(AlarmManager.RTC, next, pi);
        } catch (Throwable t) {
            // no alarm means the widget still refreshes on its half-hour tick
        }
    }

    static final String SHORTCUT_ID = "hs_icon";

    /** The home-screen icon shortcut the owner pinned from the app: its picture follows the mood, updated in place (the launcher itself never changes). */
    static ShortcutInfoCompat shortcutFor(Context ctx, String mood) {
        int res = ctx.getResources().getIdentifier("mood_" + mood, "drawable", ctx.getPackageName());
        if (res == 0) res = ctx.getResources().getIdentifier("mood_calm", "drawable", ctx.getPackageName());
        Bitmap b = BitmapFactory.decodeResource(ctx.getResources(), res);
        Intent i = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        if (i == null) i = new Intent();
        i.setAction(Intent.ACTION_MAIN);
        return new ShortcutInfoCompat.Builder(ctx, SHORTCUT_ID)
            .setShortLabel("Habit Sync")
            .setLongLabel("Habit Sync")
            .setIcon(IconCompat.createWithBitmap(b))
            .setIntent(i)
            .build();
    }

    static void updatePinned(Context ctx, String mood) {
        try {
            List<ShortcutInfoCompat> one = new ArrayList<>();
            one.add(shortcutFor(ctx, mood));
            ShortcutManagerCompat.updateShortcuts(ctx, one);
        } catch (Throwable t) {
            // nothing pinned, or the launcher refuses: the widgets and reminders still follow the mood
        }
    }

    /** The app's day ends at dayStart (3 am by default), so before that hour it is still yesterday. */
    static String todayKey(int dayStart) {
        Calendar c = Calendar.getInstance();
        c.add(Calendar.HOUR_OF_DAY, -dayStart);
        return String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }

    /** True while the picture belongs to today. After the day changes it is stale until the app is opened. */
    static boolean fresh(SharedPreferences p) {
        String day = p.getString("day", "");
        return !day.isEmpty() && day.equals(todayKey(p.getInt("dayStart", 3)));
    }

    static Class<?> providerFor(String kind) {
        if (KIND_WEEK.equals(kind)) return WeekWidget.class;
        if (KIND_TODAY.equals(kind)) return TodayWidget.class;
        return StreakWidget.class;
    }

    static int[] ids(Context ctx, AppWidgetManager m, String kind) {
        int[] a = m.getAppWidgetIds(new ComponentName(ctx, providerFor(kind)));
        return a == null ? new int[0] : a;
    }

    /** The size of a widget on the home screen in dp (portrait), or a sensible default for its kind. */
    static int[] sizeOf(AppWidgetManager m, int id, String kind) {
        Bundle o = m.getAppWidgetOptions(id);
        int w = o == null ? 0 : o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
        int h = o == null ? 0 : o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
        if (w < 40) w = KIND_STREAK.equals(kind) ? 158 : 320;
        if (h < 40) h = KIND_STREAK.equals(kind) ? 158 : KIND_WEEK.equals(kind) ? 78 : 158;
        return new int[] {w, h};
    }

    static void updateAll(Context ctx) {
        AppWidgetManager m = AppWidgetManager.getInstance(ctx);
        apply(ctx, m, ids(ctx, m, KIND_STREAK), KIND_STREAK);
        apply(ctx, m, ids(ctx, m, KIND_WEEK), KIND_WEEK);
        apply(ctx, m, ids(ctx, m, KIND_TODAY), KIND_TODAY);
    }

    /** Tapping a widget opens the app. */
    static PendingIntent openApp(Context ctx) {
        Intent i = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        if (i == null) i = new Intent();
        return PendingIntent.getActivity(ctx, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static int layoutFor(String kind) {
        if (KIND_WEEK.equals(kind)) return R.layout.widget_week;
        if (KIND_TODAY.equals(kind)) return R.layout.widget_today;
        return R.layout.widget_streak;
    }

    /** The label of the water button: the plain amount, or what is waiting for the app to pick up. */
    static String waterLabel(int pending) {
        if (pending <= 0) return "+250 ml";
        if (pending >= 1000) return String.format(Locale.US, "+%.1f L \u2713", pending / 1000.0);
        return "+" + pending + " ml \u2713";
    }

    static void apply(Context ctx, AppWidgetManager m, int[] ids, String kind) {
        if (ids == null || ids.length == 0) return;
        SharedPreferences p = sp(ctx);
        boolean fresh = fresh(p), today = KIND_TODAY.equals(kind);
        int pending = p.getInt("pendingWater", 0), frames = Math.max(0, Math.min(MAX_FRAMES, p.getInt("frames", 0)));
        String mood = currentMood(p);
        for (int id : ids) {
            try {
            // the layout already holds the empty picture, so a widget the app has not drawn yet still looks finished
            RemoteViews v = new RemoteViews(ctx.getPackageName(), layoutFor(kind));
            // the loop of this mood; if the timeline moved on to a mood that was not drawn, the nearest one that was
            List<Bitmap> loop = frames > 0 ? loadFrames(ctx, id, mood, frames) : new ArrayList<Bitmap>();
            for (int i = 0; loop.isEmpty() && frames > 0 && i < MOODS.length; i++) loop = loadFrames(ctx, id, MOODS[i], frames);
            Bitmap still = loop.isEmpty() ? null : loop.get(0);
            if (still == null) {
                File f = imgFile(ctx, id);
                still = f.exists() ? BitmapFactory.decodeFile(f.getPath()) : null;
            }
            boolean play = fresh && loop.size() >= 2;
            v.removeAllViews(R.id.w_flip);
            if (play) {
                for (Bitmap b : loop) {
                    RemoteViews fr = new RemoteViews(ctx.getPackageName(), R.layout.widget_frame);
                    fr.setImageViewBitmap(R.id.f_img, b);
                    v.addView(R.id.w_flip, fr);
                }
                v.setViewVisibility(R.id.w_flip, View.VISIBLE);
                v.setViewVisibility(R.id.w_img, View.GONE);
                v.setViewVisibility(R.id.w_stale, View.GONE);
            } else {
                // yesterday's picture holds still, fades and says so, until the app is opened
                v.setViewVisibility(R.id.w_flip, View.GONE);
                v.setViewVisibility(R.id.w_img, View.VISIBLE);
                if (still != null) {
                    v.setImageViewBitmap(R.id.w_img, still);
                    v.setInt(R.id.w_img, "setImageAlpha", fresh ? 255 : 120);
                    v.setViewVisibility(R.id.w_stale, fresh ? View.GONE : View.VISIBLE);
                } else {
                    v.setViewVisibility(R.id.w_stale, View.GONE);
                }
            }
            v.setOnClickPendingIntent(R.id.w_root, openApp(ctx));
            if (today) {
                v.setTextViewText(R.id.w_water_btn, waterLabel(pending));
                v.setViewVisibility(R.id.w_water_btn, still != null && fresh ? View.VISIBLE : View.GONE);
                Intent wi = new Intent(ctx, TodayWidget.class).setAction(TodayWidget.ACTION_WATER);
                v.setOnClickPendingIntent(R.id.w_water_btn, PendingIntent.getBroadcast(ctx, 7, wi, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            }
            m.updateAppWidget(id, v);
            } catch (Throwable t) {
                // one widget that cannot be drawn must not stop the others, or the app
            }
        }
        scheduleNext(ctx);
        updatePinned(ctx, mood);
    }
}
