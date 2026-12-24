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
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

/** The home-screen widgets are scenes drawn by the web app at each widget's exact size, one scene for each mood of the day: a sharp still picture
 *  and a few small layers over it. This class stores them, picks the scene that matches the mood right now, and lays it out. Each layer is a view
 *  with its own endless animation (res/anim/ws_*.xml), so the launcher moves it at the speed of the screen: no flipping between pictures. */
final class WidgetData {
    static final String PREFS = "habit_widget";
    static final String KIND_STREAK = "streak", KIND_WEEK = "week", KIND_TODAY = "today", KIND_AHEAD = "ahead", KIND_STEPS = "steps";
    static final String[] KINDS = {KIND_STREAK, KIND_WEEK, KIND_TODAY, KIND_AHEAD, KIND_STEPS};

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

    /** 0.18: the screen a launcher shortcut asked for, kept until the web app takes it. */
    static void putGo(Context c, String go) {
        synchronized (LOCK) {
            sp(c).edit().putString("pendingGo", go).apply();
        }
    }

    /** Returns the screen asked for once and clears it ("" when none). */
    static String takeGo(Context c) {
        synchronized (LOCK) {
            SharedPreferences p = sp(c);
            String go = p.getString("pendingGo", "");
            if (go != null && !go.isEmpty()) p.edit().remove("pendingGo").apply();
            return go == null ? "" : go;
        }
    }

    static SharedPreferences sp(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static final String[] MOODS = {"calm", "lit", "hungry", "lift", "thirsty", "risk", "cold", "sleep"};
    private static final Pattern PIC_NAME = Pattern.compile("^[a-z0-9_.]{1,80}$");
    /** What still moves when the owner asks for light motion: the figure, his light, his flame and the ring. The weather around him is left out. */
    private static final Pattern LIGHT = Pattern.compile("^(body|walk|eyes|glow|aura[12]|flame|beat|run[0-9]{0,2}|tick)$");
    private static final Pattern MOTION = Pattern.compile("^[a-z]{2,8}[0-9]{0,2}$");
    private static final Pattern SCENE_FILE = Pattern.compile("^scene_(\\d+)_([a-z]+)\\.json$");
    private static final Pattern OLD_FILE = Pattern.compile("^widget_\\d+(_[a-z]+_\\d+)?\\.(png|img)(\\.tmp)?$");
    private static final int MAX_LAYERS = 24;

    /** A stored picture. Its name says what is on it, so a picture that did not change is never sent or written again. */
    static File picFile(Context c, String name) {
        return new File(c.getFilesDir(), "wp_" + name + ".img");
    }

    static boolean validPic(String name) {
        return name != null && PIC_NAME.matcher(name).matches();
    }

    static File sceneFile(Context c, int id, String mood) {
        return new File(c.getFilesDir(), "scene_" + id + "_" + mood + ".json");
    }

    /** The names of the pictures already here. */
    static List<String> pictures(Context c) {
        List<String> out = new ArrayList<>();
        File[] files = c.getFilesDir().listFiles();
        if (files == null) return out;
        for (File f : files) {
            String n = f.getName();
            if (n.startsWith("wp_") && n.endsWith(".img")) out.add(n.substring(3, n.length() - 4));
        }
        return out;
    }

    /** Written beside the real file and moved into place, so a redraw never reads half a file. */
    static void write(File f, byte[] data) throws java.io.IOException {
        File tmp = new File(f.getPath() + ".tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(data);
        }
        if (!tmp.renameTo(f)) tmp.delete();
    }

    static String read(File f) {
        try (FileInputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
            return o.toString("UTF-8");
        } catch (Throwable t) {
            return null;
        }
    }

    /** What earlier versions left: the first picture of a loop, shown until the first scene arrives. */
    static Bitmap oldStill(Context c, int id, String mood) {
        File f = new File(c.getFilesDir(), "widget_" + id + "_" + mood + "_0.img");
        if (!f.exists()) f = new File(c.getFilesDir(), "widget_" + id + ".png");
        return f.exists() ? BitmapFactory.decodeFile(f.getPath()) : null;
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

    /** A scene with its still picture, or null when this mood has none (or its picture is missing). */
    static final class Scene {
        JSONObject o;
        Bitmap base;
        double s;
    }

    static Scene loadScene(Context c, int id, String mood) {
        try {
            String t = read(sceneFile(c, id, mood));
            if (t == null) return null;
            Scene sc = new Scene();
            sc.o = new JSONObject(t);
            sc.s = sc.o.getDouble("s");
            if (!(sc.s >= 0.5 && sc.s <= 6)) return null;
            sc.base = picture(c, sc.o.getString("base"), sc.o.getDouble("w"));
            return sc.base == null ? null : sc;
        } catch (Throwable t) {
            return null;
        }
    }

    /** A picture that is exactly wDp wide on this screen: its density says so, and the views take their size from it. */
    static Bitmap picture(Context c, String name, double wDp) {
        if (!validPic(name) || !(wDp > 0.5)) return null;
        Bitmap b = BitmapFactory.decodeFile(picFile(c, name).getPath());
        if (b != null) b.setDensity(Math.max(1, (int) Math.round(160.0 * b.getWidth() / wDp)));
        return b;
    }

    /** After a push: removes scenes no live widget or mood needs, then every picture no scene uses. */
    static void prune(Context c, JSONArray moods, int[] liveIds) {
        File[] files = c.getFilesDir().listFiles();
        if (files == null) return;
        java.util.Set<String> used = new java.util.HashSet<>();
        for (File f : files) {
            String n = f.getName();
            if (OLD_FILE.matcher(n).matches()) {
                f.delete();
                continue;
            }
            java.util.regex.Matcher m = SCENE_FILE.matcher(n);
            if (!m.matches()) continue;
            boolean mood = false, live = false;
            for (int i = 0; i < moods.length(); i++) if (m.group(2).equals(moods.optString(i))) mood = true;
            for (int id : liveIds) if (Integer.toString(id).equals(m.group(1))) live = true;
            if (!mood || !live) {
                f.delete();
                continue;
            }
            try {
                JSONObject o = new JSONObject(read(f));
                used.add(o.getString("base"));
                JSONArray l = o.getJSONArray("layers");
                for (int i = 0; i < l.length(); i++) used.add(l.getJSONObject(i).getString("p"));
            } catch (Throwable t) {
                f.delete();
            }
        }
        for (File f : files) {
            String n = f.getName();
            if (n.startsWith("wp_") && !(n.endsWith(".img") && used.contains(n.substring(3, n.length() - 4)))) f.delete();
        }
    }

    /** A removed widget leaves nothing of its own behind (shared pictures go with the next push). */
    static void deleteFiles(Context c, int[] ids) {
        File[] files = c.getFilesDir().listFiles();
        if (files == null) return;
        SharedPreferences.Editor e = sp(c).edit();
        for (int id : ids) e.remove(SHOWN + id);
        e.apply();
        for (int id : ids) {
            for (File f : files) {
                String n = f.getName();
                if (n.startsWith("scene_" + id + "_") || n.startsWith("widget_" + id + "_") || n.equals("widget_" + id + ".png")) f.delete();
            }
        }
    }

    /** Battery: the widgets have no refresh of their own (updatePeriodMillis is 0 in every res/xml/widget_*_info.xml, which used to wake the phone 48 times a
     *  day). This one alarm is the refresh: never further ahead than this, re-armed each time it fires and after a restart (StepsStart). */
    static final long MAX_AHEAD = 3 * 3600_000L;

    /** The next moment the picture has to change: a mood change from the timeline, or the day turning over, and at most MAX_AHEAD from now. Inexact and
     *  RTC on purpose (no permission, never wakes the phone): an alarm that falls due while the phone sleeps arrives when the screen comes on. */
    static void scheduleNext(Context ctx) {
        try {
            SharedPreferences p = sp(ctx);
            long now = System.currentTimeMillis(), next = now + MAX_AHEAD;
            JSONArray a = new JSONArray(p.getString("timeline", "[]"));
            for (int i = 0; i < a.length(); i++) {
                long at = a.getJSONObject(i).getLong("at");
                if (at > now + 1000 && at < next) next = at;
            }
            Calendar c = Calendar.getInstance();
            c.set(Calendar.HOUR_OF_DAY, p.getInt("dayStart", 5));
            c.set(Calendar.MINUTE, 0);
            c.set(Calendar.SECOND, 30);
            c.set(Calendar.MILLISECOND, 0);
            if (c.getTimeInMillis() <= now) c.add(Calendar.DAY_OF_MONTH, 1);
            if (c.getTimeInMillis() < next) next = c.getTimeInMillis();
            next = Math.min(next, now + MAX_AHEAD);
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            PendingIntent pi = PendingIntent.getBroadcast(ctx, 11, new Intent(ctx, MoodReceiver.class).setAction(MoodReceiver.ACTION),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            am.set(AlarmManager.RTC, next, pi);
        } catch (Throwable t) {
            // no alarm: the next visit to the app, or a restart, arms it again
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

    /** The pinned icon gets a new picture only when the mood changed (or after a restart or an update of the app, force). */
    static void pinMood(Context ctx, boolean force) {
        SharedPreferences p = sp(ctx);
        String mood = currentMood(p);
        if (!force && mood.equals(p.getString("pinnedMood", ""))) return;
        updatePinned(ctx, mood);
        p.edit().putString("pinnedMood", mood).apply();
    }

    /** True when something on the home screen follows the mood: a widget, or the pinned icon. */
    static boolean wanted(Context ctx) {
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(ctx);
            for (String kind : KINDS) if (ids(ctx, m, kind).length > 0) return true;
            android.content.pm.ShortcutManager sm = ctx.getSystemService(android.content.pm.ShortcutManager.class);
            if (sm != null) for (android.content.pm.ShortcutInfo s : sm.getPinnedShortcuts()) if (SHORTCUT_ID.equals(s.getId())) return true;
        } catch (Throwable t) {
            // not known: keep the refresh
            return true;
        }
        return false;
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

    /** The app's day ends at dayStart (5 am by default), so before that hour it is still yesterday. After an early night the app says when the new day
     *  began (stepsCut), and it counts from that minute. */
    static int startOf(SharedPreferences p, String date) {
        int base = p.getInt("dayStart", 5) * 60;
        try {
            return Math.min(base, new JSONObject(p.getString(StepsLive.CUT, "{}")).optInt(date, base));
        } catch (Throwable t) {
            return base;
        }
    }

    /** Midnight of the app's day. */
    static Calendar today(SharedPreferences p) {
        Calendar c = Calendar.getInstance();
        int min = c.get(Calendar.HOUR_OF_DAY) * 60 + c.get(Calendar.MINUTE);
        if (min < startOf(p, StepsLive.date(c.getTimeInMillis()))) c.add(Calendar.DAY_OF_MONTH, -1);
        c.set(Calendar.HOUR_OF_DAY, 0);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        return c;
    }

    static String todayKey(SharedPreferences p) {
        return StepsLive.date(today(p).getTimeInMillis());
    }

    /** True while the picture belongs to today. After the day changes it is stale until the app is opened. */
    static boolean fresh(SharedPreferences p) {
        String day = p.getString("day", "");
        return !day.isEmpty() && day.equals(todayKey(p));
    }

    static Class<?> providerFor(String kind) {
        if (KIND_WEEK.equals(kind)) return WeekWidget.class;
        if (KIND_TODAY.equals(kind)) return TodayWidget.class;
        if (KIND_AHEAD.equals(kind)) return AheadWidget.class;
        if (KIND_STEPS.equals(kind)) return StepsWidget.class;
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
        if (h < 40) h = KIND_STREAK.equals(kind) ? 158 : KIND_WEEK.equals(kind) || KIND_STEPS.equals(kind) ? 78 : 158;
        return new int[] {w, h};
    }

    /** Every widget drawn again, then the alarm and the pinned icon: used when the app sends new scenes and when the phone's battery saver changes. */
    static void updateAll(Context ctx) {
        AppWidgetManager m = AppWidgetManager.getInstance(ctx);
        for (String kind : KINDS) draw(ctx, m, ids(ctx, m, kind), kind, true);
        after(ctx, false);
    }

    /** The alarm's refresh (MoodReceiver): only the widgets whose picture changes are given to the launcher, the steps keep counting, the alarm is armed again. */
    static void refresh(Context ctx) {
        AppWidgetManager m = AppWidgetManager.getInstance(ctx);
        for (String kind : KINDS) draw(ctx, m, ids(ctx, m, kind), kind, false);
        if (ids(ctx, m, KIND_STEPS).length > 0) {
            StepsLive.arm(ctx, true);
            StepsService.start(ctx);
        }
        after(ctx, false);
    }

    /** After a restart of the phone or an update of the app (StepsStart): the launcher only has the empty layouts and the alarm is gone. Everything is
     *  drawn again, the pinned icon too, and the alarm is armed. */
    static void restart(Context ctx) {
        AppWidgetManager m = AppWidgetManager.getInstance(ctx);
        for (String kind : KINDS) draw(ctx, m, ids(ctx, m, kind), kind, true);
        if (ids(ctx, m, KIND_STEPS).length > 0) StepsLive.arm(ctx, true);
        after(ctx, true);
    }

    private static void after(Context ctx, boolean force) {
        if (wanted(ctx)) scheduleNext(ctx);
        pinMood(ctx, force);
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
        if (KIND_AHEAD.equals(kind)) return R.layout.widget_ahead;
        if (KIND_STEPS.equals(kind)) return R.layout.widget_steps;
        return R.layout.widget_streak;
    }

    /** The label of the water button: the plain amount, or what is waiting for the app to pick up. */
    static String waterLabel(int pending) {
        if (pending <= 0) return "+250 ml";
        if (pending >= 1000) return String.format(Locale.US, "+%.1f L \u2713", pending / 1000.0);
        return "+" + pending + " ml \u2713";
    }

    /** The launcher asked (a widget was added, resized or Android's own update): always drawn. */
    static void apply(Context ctx, AppWidgetManager m, int[] ids, String kind) {
        if (ids == null || ids.length == 0) return;
        draw(ctx, m, ids, kind, true);
        after(ctx, false);
    }

    static final String SHOWN = "shown_";

    /** What a widget's picture is made of right now: the mood, whether it is today's, the motion, the scenes stored for it, the water waiting, the steps.
     *  null when nothing is stored for it yet (then it is always drawn). */
    static String look(Context ctx, int id, String kind) {
        try {
            SharedPreferences p = sp(ctx);
            boolean steps = KIND_STEPS.equals(kind), fresh = fresh(p) || (steps && StepsLive.knowsToday(ctx));
            String mood = currentMood(p);
            StringBuilder b = new StringBuilder(kind).append('|').append(mood).append('|').append(fresh).append('|').append(motion(ctx))
                .append('|').append(ctx.getResources().getDisplayMetrics().density);
            boolean any = false;
            for (String m : MOODS) {
                File f = sceneFile(ctx, id, m);
                if (!f.exists()) continue;
                any = true;
                b.append('|').append(m).append(f.lastModified()).append(':').append(f.length());
            }
            if (!any) return null;
            if (KIND_TODAY.equals(kind)) b.append("|w").append(p.getInt("pendingWater", 0));
            if (steps) b.append("|s").append(StepsLive.stamp(ctx, mood, fresh));
            return b.toString();
        } catch (Throwable t) {
            return null;
        }
    }

    /** Draws the widgets of one kind. Unless forced, a widget whose picture would be the same is left alone: no new RemoteViews, nothing restarts its motion. */
    private static void draw(Context ctx, AppWidgetManager m, int[] ids, String kind, boolean force) {
        if (ids == null || ids.length == 0) return;
        SharedPreferences p = sp(ctx);
        for (int id : ids) {
            try {
                String look = look(ctx, id, kind);
                if (!force && look != null && look.equals(p.getString(SHOWN + id, ""))) continue;
                m.updateAppWidget(id, build(ctx, id, kind));
                if (look == null) p.edit().remove(SHOWN + id).apply();
                else p.edit().putString(SHOWN + id, look).apply();
            } catch (Throwable t) {
                // one widget that cannot be drawn must not stop the others, or the app
            }
        }
    }

    /** Water was poured from the widget: only the button's words change, so nothing on the widget starts its motion again. */
    static void applyWater(Context ctx) {
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(ctx);
            int[] ids = ids(ctx, m, KIND_TODAY);
            if (ids.length == 0) return;
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_today);
            v.setTextViewText(R.id.w_water_btn, waterLabel(sp(ctx).getInt("pendingWater", 0)));
            m.partiallyUpdateAppWidget(ids, v);
        } catch (Throwable t) {
            // the next full redraw shows it
        }
    }

    /** One widget, ready for the launcher. */
    static RemoteViews build(Context ctx, int id, String kind) {
        SharedPreferences p = sp(ctx);
        boolean steps = KIND_STEPS.equals(kind), fresh = fresh(p) || (steps && StepsLive.knowsToday(ctx));
        String mood = currentMood(p);
        // the layout already holds the empty picture, so a widget the app has not drawn yet still looks finished
        RemoteViews v = new RemoteViews(ctx.getPackageName(), layoutFor(kind));
        Scene sc = loadScene(ctx, id, mood);
        // the timeline moved on to a mood that was not drawn: the nearest one that was
        for (int i = 0; sc == null && i < MOODS.length; i++) sc = loadScene(ctx, id, MOODS[i]);
        Bitmap still = sc == null ? oldStill(ctx, id, mood) : null;
        v.removeAllViews(R.id.w_layers);
        if (steps) v.removeAllViews(R.id.w_back);
        if (sc != null) {
            v.setImageViewBitmap(R.id.w_base, sc.base);
            v.setInt(R.id.w_base, "setImageAlpha", fresh ? 255 : 120);
            if (steps) {
                Bitmap live = StepsLive.draw(ctx, sc.o);
                if (live != null) v.setImageViewBitmap(R.id.w_live, live);
                v.setInt(R.id.w_live, "setImageAlpha", fresh ? 255 : 120);
                p.edit().putString(StepsLive.BUILT + id, StepsLive.stamp(ctx, mood, fresh)).apply();
            }
            layers(ctx, v, sc, fresh, steps ? StepsLive.twelfths(ctx) : -1);
        } else if (still != null) {
            v.setImageViewBitmap(R.id.w_img, still);
            v.setInt(R.id.w_img, "setImageAlpha", fresh ? 255 : 120);
        }
        v.setViewVisibility(R.id.w_scene, sc != null ? View.VISIBLE : View.GONE);
        v.setViewVisibility(R.id.w_img, sc != null ? View.GONE : View.VISIBLE);
        // yesterday's picture holds still, fades and says so, until the app is opened
        boolean drawn = sc != null || still != null;
        v.setViewVisibility(R.id.w_stale, drawn && !fresh ? View.VISIBLE : View.GONE);
        v.setOnClickPendingIntent(R.id.w_root, openApp(ctx));
        if (KIND_TODAY.equals(kind)) {
            v.setTextViewText(R.id.w_water_btn, waterLabel(p.getInt("pendingWater", 0)));
            v.setViewVisibility(R.id.w_water_btn, drawn && fresh ? View.VISIBLE : View.GONE);
            Intent wi = new Intent(ctx, TodayWidget.class).setAction(TodayWidget.ACTION_WATER);
            v.setOnClickPendingIntent(R.id.w_water_btn, PendingIntent.getBroadcast(ctx, 7, wi, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
        return v;
    }

    /** full, light or still: the owner's choice, and always still while the phone saves battery. */
    static String motion(Context ctx) {
        try {
            android.os.PowerManager pm = (android.os.PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
            if (pm != null && pm.isPowerSaveMode()) return "still";
        } catch (Throwable t) {
            // the owner's choice counts
        }
        return sp(ctx).getString("motion", "full");
    }

    /** Lays the small pictures over the still one, each in a view that carries its own motion. Asking for child 0 starts the motion at once. */
    private static void layers(Context ctx, RemoteViews v, Scene sc, boolean fresh, int run) {
        String motion = motion(ctx);
        boolean play = fresh && !"still".equals(motion), light = "light".equals(motion);
        JSONArray a = sc.o.optJSONArray("layers");
        if (a == null) return;
        float dp = ctx.getResources().getDisplayMetrics().density;
        for (int i = 0; i < Math.min(a.length(), MAX_LAYERS); i++) {
            try {
                JSONObject o = a.getJSONObject(i);
                String m = o.getString("m");
                if (!MOTION.matcher(m).matches()) continue;
                // the light on the steps ring goes as far as the steps have come by now
                if (run >= 0 && m.startsWith("run")) {
                    if (run == 0) continue;
                    m = "run" + run;
                }
                boolean figure = "body".equals(m) || "walk".equals(m), eyes = "eyes".equals(m);
                // a widget that holds still shows the figure only
                if (!play && !figure && !eyes && !(fresh && "glow".equals(m))) continue;
                if (light && !LIGHT.matcher(m).matches()) continue;
                if (play && eyes) continue;
                int layout = play ? ctx.getResources().getIdentifier("ws_" + m, "layout", ctx.getPackageName()) : R.layout.ws_still;
                Bitmap b = picture(ctx, o.getString("p"), o.getDouble("w"));
                if (layout == 0 || b == null) continue;
                RemoteViews lv = new RemoteViews(ctx.getPackageName(), layout);
                lv.setViewPadding(R.id.ws_flip, Math.max(0, (int) Math.round(o.getDouble("x") * dp)), Math.max(0, (int) Math.round(o.getDouble("y") * dp)), 0, 0);
                lv.setImageViewBitmap(R.id.ws_img, b);
                if (!play) {
                    lv.setInt(R.id.ws_img, "setImageAlpha", fresh ? 255 : 120);
                } else {
                    if (figure && i + 1 < a.length() && "eyes".equals(a.getJSONObject(i + 1).optString("m"))) {
                        // the eyes ride inside the body's view, so they move with it and add their own look and blink
                        JSONObject e = a.getJSONObject(i + 1);
                        Bitmap eb = picture(ctx, e.getString("p"), e.getDouble("w"));
                        if (eb != null) {
                            lv.setImageViewBitmap(R.id.ws_img2, eb);
                            lv.setDisplayedChild(R.id.ws_flip2, 0);
                        }
                    }
                    lv.setDisplayedChild(R.id.ws_flip, 0);
                }
                // what drifts behind the numbers of the steps widget has a place of its own, under them
                v.addView(run >= 0 && o.optInt("b", 0) == 1 ? R.id.w_back : R.id.w_layers, lv);
            } catch (Throwable t) {
                // one layer that cannot be shown leaves the rest of the widget as it is
            }
        }
    }
}
