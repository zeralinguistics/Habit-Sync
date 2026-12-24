package app.habitsync.hunter;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;

/** Live steps: listens to the phone's own step counter, app open or closed. The counting itself is done by the sensor chip. While the screen is on every
 *  step reaches the widget within five seconds (the first one after a second); while it is off the chip collects them and hands them over in one go, so the phone can sleep.
 *  Android shows a silent notification for as long as an app does this. */
public class StepsService extends Service implements SensorEventListener {
    private static final String CHANNEL = "steps-live";
    private static final int NOTE = 7301, FIRST_MS = 1000, DRAW_MS = 5000, HEALTH_MS = 300000, BATCH_US = 300000000;
    private final Handler main = new Handler(Looper.getMainLooper());
    private SensorManager sensors;
    private boolean awake, drawing;
    private int shown = -1;
    private long drawnAt;

    /** Starts it when the owner turned it on and Android allows it now. */
    static void start(Context c) {
        try {
            if (StepsLive.counting(c)) c.startForegroundService(new Intent(c, StepsService.class));
        } catch (Throwable t) {
            // not allowed from the background: the next visit to the app starts it
        }
    }

    static void stop(Context c) {
        try {
            c.stopService(new Intent(c, StepsService.class));
        } catch (Throwable t) {
            // it was not running
        }
    }

    private final BroadcastReceiver screen = new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent i) {
            if (PowerManager.ACTION_POWER_SAVE_MODE_CHANGED.equals(i.getAction())) WidgetData.updateAll(getApplicationContext());
            else {
                boolean on = Intent.ACTION_SCREEN_ON.equals(i.getAction());
                noteScreen(getApplicationContext(), on, System.currentTimeMillis());
                listen(on);
            }
        }
    };

    /** The screen log: when the screen went on and off over the last three days, as [[ms, 1 on or 0 off], ...], oldest first, at most 300 entries.
     *  The app reads it with steps() and takes the night from it: the phone put down in the evening and picked up in the morning. */
    static final String SCREEN = "screenLog";
    private static final long SCREEN_KEEP = 72L * 3600000L;
    private static final int SCREEN_MAX = 300;

    static void noteScreen(Context c, boolean on, long now) {
        try {
            android.content.SharedPreferences p = WidgetData.sp(c);
            org.json.JSONArray old = new org.json.JSONArray(p.getString(SCREEN, "[]")), out = new org.json.JSONArray();
            org.json.JSONArray last = old.length() > 0 ? old.optJSONArray(old.length() - 1) : null;
            if (last != null && last.optInt(1, -1) == (on ? 1 : 0)) return;
            for (int i = Math.max(0, old.length() - SCREEN_MAX + 1); i < old.length(); i++) {
                org.json.JSONArray e = old.optJSONArray(i);
                if (e != null && e.optLong(0) > now - SCREEN_KEEP && e.optLong(0) <= now) out.put(e);
            }
            out.put(new org.json.JSONArray().put(now).put(on ? 1 : 0));
            p.edit().putString(SCREEN, out.toString()).apply();
        } catch (Throwable t) {
            // a lost entry only means the night is guessed from the app's own times
        }
    }

    private final Runnable health = new Runnable() {
        @Override
        public void run() {
            if (!awake) return;
            StepsLive.refresh(getApplicationContext(), () -> {});
            main.postDelayed(this, HEALTH_MS);
        }
    };

    private final Runnable draw = () -> {
        drawing = false;
        if (awake) show();
    };

    @Override
    public void onCreate() {
        super.onCreate();
        try {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Live steps", NotificationManager.IMPORTANCE_MIN);
            ch.setShowBadge(false);
            getSystemService(NotificationManager.class).createNotificationChannel(ch);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) startForeground(NOTE, note(), ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH);
            else startForeground(NOTE, note());
        } catch (Throwable t) {
            stopSelf();
            return;
        }
        sensors = (SensorManager) getSystemService(SENSOR_SERVICE);
        IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_ON);
        f.addAction(Intent.ACTION_SCREEN_OFF);
        f.addAction(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED);
        registerReceiver(screen, f);
        PowerManager p = (PowerManager) getSystemService(POWER_SERVICE);
        listen(p == null || p.isInteractive());
    }

    /** At once while someone can see it, in batches of five minutes while nobody can. */
    private void listen(boolean on) {
        awake = on;
        main.removeCallbacks(health);
        Sensor s = sensors == null ? null : sensors.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
        if (s == null) {
            stopSelf();
            return;
        }
        sensors.unregisterListener(this);
        sensors.registerListener(this, s, SensorManager.SENSOR_DELAY_NORMAL, on ? 0 : BATCH_US);
        if (on) {
            show();
            main.post(health);
        }
    }

    @Override
    public void onSensorChanged(SensorEvent e) {
        long wall = System.currentTimeMillis() - Math.max(0, SystemClock.elapsedRealtimeNanos() - e.timestamp) / 1000000L;
        if (StepsLive.count(this, (long) e.values[0], wall, System.currentTimeMillis() - SystemClock.elapsedRealtime()) && awake && !drawing) {
            drawing = true;
            main.postDelayed(draw, SystemClock.elapsedRealtime() - drawnAt >= DRAW_MS ? FIRST_MS : DRAW_MS);
        }
    }

    @Override
    public void onAccuracyChanged(Sensor s, int a) {}

    private void show() {
        int n = StepsLive.steps(this, 0);
        if (n == shown) return;
        shown = n;
        drawnAt = SystemClock.elapsedRealtime();
        StepsLive.redraw(getApplicationContext());
        HabitWidgetPlugin.moved();
        try {
            getSystemService(NotificationManager.class).notify(NOTE, note());
        } catch (Throwable t) {
            // the widget is what counts
        }
    }

    private Notification note() {
        return new Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_steps)
            .setContentTitle(String.format(java.util.Locale.US, "%,d steps", StepsLive.steps(this, 0)))
            .setContentIntent(WidgetData.openApp(this))
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setOngoing(true)
            .build();
    }

    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        main.removeCallbacksAndMessages(null);
        try {
            if (sensors != null) sensors.unregisterListener(this);
            unregisterReceiver(screen);
        } catch (Throwable t) {
            // it never got as far as listening
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent i) {
        return null;
    }
}
