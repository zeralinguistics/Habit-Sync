package app.habitsync.hunter;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BlurMaskFilter;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.health.connect.AggregateRecordsRequest;
import android.health.connect.AggregateRecordsResponse;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.TimeInstantRangeFilter;
import android.health.connect.datatypes.StepsRecord;
import android.os.Build;
import android.os.OutcomeReceiver;
import android.os.SystemClock;
import android.widget.RemoteViews;
import androidx.annotation.RequiresApi;
import java.time.Instant;
import java.util.Calendar;
import java.util.Iterator;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicInteger;
import org.json.JSONArray;
import org.json.JSONObject;

/** The steps while the app is closed. They come from two places: the phone's own step counter (StepsService), at once, and Health Connect (Samsung Health,
 *  the watch), whenever it has something new. Kept is one total per date since midnight, plus how it stood through the night, so a late walk can be counted
 *  for the day before: engine-move.js has the same rule, change both together. This class also draws the ring, the number, the minutes and the kcal of the Steps
 *  widget (A.live in widget-art.js is the same drawing for the preview). Read-only, and nothing leaves the phone. */
final class StepsLive {
    static final String READ = "android.permission.health.READ_STEPS", BACK = "android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND", MOVE = "android.permission.ACTIVITY_RECOGNITION";
    static final String APP = "stepsApp", RAW = "stepsRaw", CUT = "stepsCut", NIGHT = "stepsNight", GOAL = "stepsGoal", ACT = "stepsAct", BUILT = "stepsBuilt", ON = "stepsLive";
    private static final int LAST = 360, HOUR = 3600000;

    private StepsLive() {}

    /* ---------------- may it count by itself ---------------- */

    /** The phone has a step counter and the owner lets the app listen to it. */
    static boolean sensor(Context c) {
        return c.getPackageManager().hasSystemFeature(PackageManager.FEATURE_SENSOR_STEP_COUNTER);
    }

    static boolean mayListen(Context c) {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || c.checkSelfPermission(MOVE) == PackageManager.PERMISSION_GRANTED;
    }

    static boolean counting(Context c) {
        return WidgetData.sp(c).getBoolean(ON, false) && sensor(c) && mayListen(c);
    }

    /** Health Connect in the background: 1 allowed, 0 can be asked for, -1 this phone has no such thing. */
    static int health(Context c) {
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE || c.getSystemService(HealthConnectManager.class) == null) return -1;
            c.getPackageManager().getPermissionInfo(BACK, 0);
            return c.checkSelfPermission(READ) == PackageManager.PERMISSION_GRANTED && c.checkSelfPermission(BACK) == PackageManager.PERMISSION_GRANTED ? 1 : 0;
        } catch (Throwable t) {
            return -1;
        }
    }

    /** "on": it counts by itself. "ask": it could. "": this phone cannot. */
    static String state(Context c) {
        boolean on = WidgetData.sp(c).getBoolean(ON, false);
        if (on && (counting(c) || health(c) == 1)) return "on";
        return sensor(c) || health(c) >= 0 ? "ask" : "";
    }

    /* ---------------- the days ---------------- */

    /** The app's day, `back` days ago. */
    static String key(Context c, int back) {
        Calendar d = day(c, back);
        return String.format(Locale.US, "%04d-%02d-%02d", d.get(Calendar.YEAR), d.get(Calendar.MONTH) + 1, d.get(Calendar.DAY_OF_MONTH));
    }

    /** Its midnight. The app's day ends at 3 am, but its steps are counted from midnight, as in the app. */
    static Calendar day(Context c, int back) {
        Calendar d = Calendar.getInstance();
        d.add(Calendar.HOUR_OF_DAY, -WidgetData.sp(c).getInt("dayStart", 3));
        d.add(Calendar.DAY_OF_MONTH, -back);
        d.set(Calendar.HOUR_OF_DAY, 0);
        d.set(Calendar.MINUTE, 0);
        d.set(Calendar.SECOND, 0);
        d.set(Calendar.MILLISECOND, 0);
        return d;
    }

    private static JSONObject map(SharedPreferences p, String name) {
        try {
            return new JSONObject(p.getString(name, "{}"));
        } catch (Throwable t) {
            return new JSONObject();
        }
    }

    /** What the app knows: {goal, days: {day: steps}, cut: {date: minute the day before ends}, night: {date: steps before it}}. */
    static void fromApp(Context c, String json) {
        try {
            JSONObject o = new JSONObject(json);
            WidgetData.sp(c).edit().putString(APP, o.getJSONObject("days").toString()).putInt(GOAL, Math.max(1, o.optInt("goal", 8000)))
                .putString(CUT, String.valueOf(o.optJSONObject("cut"))).putString(NIGHT, String.valueOf(o.optJSONObject("night")))
                .putString(ACT, String.valueOf(o.optJSONObject("act"))).apply();
        } catch (Throwable t) {
            // the last good numbers stay
        }
        // the app has read more (the watch): count on from there
        String k = key(c, 0);
        long now = System.currentTimeMillis();
        SharedPreferences p = WidgetData.sp(c);
        int app = map(p, APP).optInt(k, 0);
        if (k.equals(date(now)) && app > steps(c, 0) && map(p, RAW).has(k)) reach(c, k, minute(now), app + night(p, map(p, RAW), k));
    }

    static String date(long at) {
        return String.format(Locale.US, "%tF", at);
    }

    static int minute(long at) {
        Calendar d = Calendar.getInstance();
        d.setTimeInMillis(at);
        return d.get(Calendar.HOUR_OF_DAY) * 60 + d.get(Calendar.MINUTE);
    }

    private static int raw(JSONObject all, String date) {
        JSONObject r = all.optJSONObject(date);
        return r == null ? 0 : r.optInt("s", 0);
    }

    /** What was walked on that date before the day before it ended. */
    private static int night(SharedPreferences p, JSONObject all, String date) {
        int cut = map(p, CUT).optInt(date, Math.min(2, p.getInt("dayStart", 3)) * 60), v = map(p, NIGHT).optInt(date, 0);
        JSONObject r = all.optJSONObject(date), t = r == null ? null : r.optJSONObject("t");
        if (t != null) for (Iterator<String> it = t.keys(); it.hasNext(); ) {
            String k = it.next();
            if (Integer.parseInt(k) <= cut) v = Math.max(v, t.optInt(k, 0));
        }
        return Math.min(v, Math.max(raw(all, date), v == 0 ? 0 : map(p, NIGHT).optInt(date, 0)));
    }

    /** The steps of an app day, `back` days ago: its date's total, less its own small hours, plus those of the next date. The app may know more. */
    static int steps(Context c, int back) {
        SharedPreferences p = WidgetData.sp(c);
        JSONObject all = map(p, RAW);
        String k = key(c, back), n = key(c, back - 1);
        int own = raw(all, k) > 0 ? Math.max(0, raw(all, k) - night(p, all, k)) + night(p, all, n) : 0;
        return Math.max(0, Math.max(map(p, APP).optInt(k, 0), own));
    }

    /** Today was counted here, so the widget is not yesterday's even if the app was not opened yet. */
    static boolean knowsToday(Context c) {
        return map(WidgetData.sp(c), RAW).has(key(c, 0));
    }

    /** Writes a date's total since midnight, as it stood at that moment. Totals only grow; the last ten dates are kept. */
    private static void keep(SharedPreferences p, JSONObject all, String date, int minute, long total) throws org.json.JSONException {
        JSONObject r = all.optJSONObject(date);
        if (r == null) all.put(date, r = new JSONObject().put("s", 0).put("t", new JSONObject()));
        int v = (int) Math.max(r.optInt("s", 0), Math.min(200000, Math.max(0, total)));
        r.put("s", v);
        if (minute >= 0 && minute <= LAST) r.getJSONObject("t").put(String.valueOf(Math.max(10, (minute + 9) / 10 * 10)), v);
        while (all.length() > 10) {
            String old = null;
            for (Iterator<String> it = all.keys(); it.hasNext(); ) {
                String k = it.next();
                if (old == null || k.compareTo(old) < 0) old = k;
            }
            all.remove(old);
        }
        p.edit().putString(RAW, all.toString()).apply();
    }

    /** A total read from Health Connect. */
    static synchronized void reach(Context c, String date, int minute, long total) {
        try {
            SharedPreferences p = WidgetData.sp(c);
            JSONObject all = map(p, RAW);
            // it already holds what was walked until now: the phone's own count goes on from this moment, so nothing is added twice
            if (minute >= 0 && total > raw(all, date)) p.edit().putLong("stepsUntil", start(date) + (minute + 1) * 60000L).apply();
            keep(p, all, date, minute, total);
        } catch (Throwable t) {
            // the next reading tries again
        }
    }

    private static long start(String date) {
        String[] a = date.split("-");
        Calendar d = Calendar.getInstance();
        d.clear();
        d.set(Integer.parseInt(a[0]), Integer.parseInt(a[1]) - 1, Integer.parseInt(a[2]));
        return d.getTimeInMillis();
    }

    /** One report of the phone's step counter: `total` steps since the phone was started at `boot`. True when steps were added. */
    static synchronized boolean count(Context c, long total, long at, long boot) {
        try {
            SharedPreferences p = WidgetData.sp(c);
            long last = p.getLong("sensorCount", -1), when = p.getLong("sensorAt", 0), then = p.getLong("sensorBoot", 0);
            boolean restarted = total < last || Math.abs(boot - then) > 10 * 60000L;
            p.edit().putLong("sensorCount", total).putLong("sensorAt", at).putLong("sensorBoot", boot).apply();
            // the first report only says where the counter stands; after a long silence nobody knows which day the steps belong to
            if (last < 0 || at < when || (!date(at).equals(date(when)) && at - when > HOUR)) return false;
            long add = restarted ? total : total - last;
            long until = p.getLong("stepsUntil", 0);
            if (until > when && at - until < 86400000L) add = at <= until ? 0 : Math.round((double) add * (at - until) / (at - when));
            if (add <= 0 || add > 60000) return false;
            JSONObject all = map(p, RAW);
            String d = date(at);
            // never start a date below what the app already shows for it
            long base = all.has(d) ? raw(all, d) : d.equals(key(c, 0)) ? map(p, APP).optInt(d, 0) + map(p, NIGHT).optInt(d, 0) : 0;
            keep(p, all, d, minute(at), Math.max(base, raw(all, d)) + add);
            return true;
        } catch (Throwable t) {
            return false;
        }
    }

    /* ---------------- reading ---------------- */

    /** Reads today and yesterday (a watch often hands its last steps over late), redraws, then calls done. */
    static void refresh(Context c, Runnable done) {
        try {
            if (health(c) == 1 && WidgetData.sp(c).getBoolean(ON, false)) {
                read(c, done);
                return;
            }
        } catch (Throwable t) {
            // drawn with what is known
        }
        redraw(c);
        done.run();
    }

    @RequiresApi(Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
    private static void read(final Context c, final Runnable done) {
        HealthConnectManager m = c.getSystemService(HealthConnectManager.class);
        final AtomicInteger left = new AtomicInteger(2);
        for (int back = 0; back < 2; back++) {
            // whole dates, midnight to midnight: a day that was stored as one block cannot be cut here
            Calendar d = Calendar.getInstance();
            d.add(Calendar.DAY_OF_MONTH, -back);
            d.set(Calendar.HOUR_OF_DAY, 0);
            d.set(Calendar.MINUTE, 0);
            d.set(Calendar.SECOND, 0);
            d.set(Calendar.MILLISECOND, 0);
            final String key = date(d.getTimeInMillis());
            final int min = back == 0 ? minute(System.currentTimeMillis()) : -1;
            try {
                Instant from = d.toInstant(), to = Instant.now();
                if (back == 1) {
                    d.add(Calendar.DAY_OF_MONTH, 1);
                    to = d.toInstant();
                }
                AggregateRecordsRequest<Long> q = new AggregateRecordsRequest.Builder<Long>(new TimeInstantRangeFilter.Builder().setStartTime(from).setEndTime(to).build())
                    .addAggregationType(StepsRecord.STEPS_COUNT_TOTAL)
                    .build();
                m.aggregate(q, c.getMainExecutor(), new OutcomeReceiver<AggregateRecordsResponse<Long>, HealthConnectException>() {
                    @Override
                    public void onResult(AggregateRecordsResponse<Long> r) {
                        Long n = r.get(StepsRecord.STEPS_COUNT_TOTAL);
                        if (n != null && n > 0) reach(c, key, min, n);
                        one(c, left, done);
                    }

                    @Override
                    public void onError(HealthConnectException e) {
                        one(c, left, done);
                    }
                });
            } catch (Throwable t) {
                one(c, left, done);
            }
        }
    }

    private static void one(Context c, AtomicInteger left, Runnable done) {
        if (left.decrementAndGet() != 0) return;
        redraw(c);
        done.run();
    }

    /** What the picture on the home screen was built for: while that is the same, only the numbers are replaced and nothing starts its motion again. */
    static String stamp(Context c, String mood, boolean fresh) {
        return key(c, 0) + mood + fresh + twelfths(c);
    }

    /** How far the light runs along the ring, in twelfths. */
    static int twelfths(Context c) {
        return (int) Math.min(12, Math.floor(12.0 * steps(c, 0) / Math.max(1, WidgetData.sp(c).getInt(GOAL, 8000)) + 0.02));
    }

    static void redraw(Context c) {
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            int[] ids = WidgetData.ids(c, m, WidgetData.KIND_STEPS);
            if (ids.length == 0) return;
            SharedPreferences p = WidgetData.sp(c);
            String mood = WidgetData.currentMood(p);
            boolean fresh = WidgetData.fresh(p) || knowsToday(c);
            for (int id : ids) {
                WidgetData.Scene sc = stamp(c, mood, fresh).equals(p.getString(BUILT + id, "")) ? WidgetData.loadScene(c, id, mood) : null;
                Bitmap b = sc == null ? null : draw(c, sc.o);
                if (b == null) {
                    WidgetData.apply(c, m, new int[] {id}, WidgetData.KIND_STEPS);
                    continue;
                }
                RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_steps);
                v.setImageViewBitmap(R.id.w_live, b);
                m.partiallyUpdateAppWidget(id, v);
            }
        } catch (Throwable t) {
            // the next half-hour refresh draws it
        }
    }

    /** When the phone has no step counter of its own: Health Connect about once a minute, but only when the phone is awake anyway. The alarm never wakes
     *  it, so it is due the moment the screen comes on. With the counter running, a quarter of an hour is enough as a safety net. */
    static void arm(Context c, boolean on) {
        try {
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            PendingIntent pi = PendingIntent.getBroadcast(c, 12, new Intent(c, StepsWidget.class).setAction(StepsWidget.ACTION_TICK),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            if (am == null) return;
            if (on && health(c) == 1) am.set(AlarmManager.ELAPSED_REALTIME, SystemClock.elapsedRealtime() + (counting(c) ? AlarmManager.INTERVAL_FIFTEEN_MINUTES : 60000), pi);
            else am.cancel(pi);
        } catch (Throwable t) {
            // the widget's own half-hour refresh remains
        }
    }

    /* ---------------- drawing ---------------- */

    /** The ring, the number, the goal, the active minutes and the active kcal on a clear picture as large as the widget, or null when this scene has no places for them. */
    static Bitmap draw(Context c, JSONObject scene) {
        try {
            JSONObject l = scene.optJSONObject("live");
            if (l == null) return null;
            double w = scene.getDouble("w"), h = scene.getDouble("h"), s = scene.getDouble("s");
            Bitmap b = Bitmap.createBitmap(Math.max(1, (int) Math.round(w * s)), Math.max(1, (int) Math.round(h * s)), Bitmap.Config.ARGB_8888);
            b.setDensity(Math.max(1, (int) Math.round(160.0 * b.getWidth() / w)));
            Canvas k = new Canvas(b);
            k.scale((float) (b.getWidth() / w), (float) (b.getHeight() / h));
            int goal = Math.max(1, WidgetData.sp(c).getInt(GOAL, 8000)), now = steps(c, 0);
            int c1 = Color.parseColor(l.getString("c")), c2 = Color.parseColor(l.getString("c2"));
            ring(k, f(l, "cx"), f(l, "cy"), f(l, "r"), f(l, "lw"), Math.min(1f, now / (float) goal), c1, c2);

            Paint t = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
            t.setTypeface(font(c));
            words(k, t, String.format(Locale.US, "%,d", now), f(l, "nx"), f(l, "ny"), f(l, "ns"), f(l, "nw"), 0, Color.WHITE);
            words(k, t, "OF " + String.format(Locale.US, "%,d", goal) + " STEPS", f(l, "nx"), f(l, "ly"), f(l, "ls"), f(l, "nw"), 0.06f, Color.argb(168, 214, 224, 255));

            // on the right the active minutes and kcal: what the app knew, and what every step since has added
            JSONObject a = map(WidgetData.sp(c), ACT);
            boolean today = key(c, 0).equals(a.optString("day"));
            double min = (today ? a.optDouble("m0", 0) : 0) + now / 102.0;
            double kcal = (today ? a.optDouble("kcal", 0) : 0) + Math.max(0, now - (today ? a.optInt("steps", 0) : 0)) * a.optDouble("per", 0.04);
            JSONArray rows = l.optJSONArray("rows");
            for (int i = 0; rows != null && i < Math.min(2, rows.length()); i++) {
                JSONObject r = rows.getJSONObject(i);
                int n = (int) Math.round(i == 0 ? min : kcal), g = Math.max(1, a.optInt(i == 0 ? "minGoal" : "kcalGoal", i == 0 ? 60 : 400));
                ring(k, f(r, "cx"), f(r, "cy"), f(r, "r"), f(r, "lw"), Math.min(1f, n / (float) g), Color.parseColor(r.getString("c")), Color.parseColor(r.getString("c2")));
                String big = String.format(Locale.US, "%,d", n), small = "/" + String.format(Locale.US, "%,d", g) + (i == 0 ? " min" : " kcal");
                float vs = f(r, "vs"), us = f(r, "us"), gap = us * 0.22f, y = f(r, "cy") + vs * 0.33f;
                t.setLetterSpacing(0);
                t.setTextSize(vs);
                float wa = t.measureText(big);
                t.setTextSize(us);
                float fit = Math.min(1, f(r, "w") / (wa + gap + t.measureText(small)));
                words(k, t, big, f(r, "tx"), y, vs * fit, 9999, 0, Color.WHITE);
                words(k, t, small, f(r, "tx") + (wa + gap) * fit, y, us * fit, 9999, 0, Color.argb(168, 214, 224, 255));
            }
            return b;
        } catch (Throwable t) {
            return null;
        }
    }

    private static float f(JSONObject o, String k) throws org.json.JSONException {
        return (float) o.getDouble(k);
    }

    private static Typeface font(Context c) {
        try {
            return c.getResources().getFont(R.font.hs_num);
        } catch (Throwable t) {
            return Typeface.create("sans-serif-condensed", Typeface.BOLD);
        }
    }

    /** One line of text, made smaller when it is wider than its place. */
    private static void words(Canvas k, Paint t, String s, float x, float y, float size, float max, float spacing, int color) {
        t.setLetterSpacing(spacing);
        t.setTextSize(size);
        float w = t.measureText(s);
        if (w > max) t.setTextSize(size * max / w);
        t.setColor(color);
        k.drawText(s, x, y, t);
    }

    private static void ring(Canvas k, float cx, float cy, float r, float lw, float part, int c1, int c2) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setStrokeWidth(lw);
        p.setColor(Color.argb(19, 255, 255, 255));
        k.drawCircle(cx, cy, r, p);
        if (part <= 0) return;
        float sweep = 360 * Math.max(0.004f, part);
        RectF o = new RectF(cx - r, cy - r, cx + r, cy + r);
        p.setColor(c1);
        p.setMaskFilter(new BlurMaskFilter(lw * 0.9f, BlurMaskFilter.Blur.NORMAL));
        k.drawArc(o, -90, sweep, false, p);
        p.setMaskFilter(null);
        p.setShader(new LinearGradient(cx - r, cy - r, cx + r, cy + r, c2, c1, Shader.TileMode.CLAMP));
        k.drawArc(o, -90, sweep, false, p);
        p.setShader(null);
        if (lw < 5) return;
        float ri = r - lw * 0.22f, a = (float) Math.toRadians(-90 + sweep);
        p.setStrokeWidth(lw * 0.2f);
        p.setColor(Color.argb(87, 255, 255, 255));
        k.drawArc(new RectF(cx - ri, cy - ri, cx + ri, cy + ri), -87, Math.max(0.6f, sweep - 6), false, p);
        p.setStyle(Paint.Style.FILL);
        p.setColor(Color.argb(230, 255, 255, 255));
        k.drawCircle(cx + (float) Math.cos(a) * r, cy + (float) Math.sin(a) * r, lw * 0.14f, p);
    }
}
