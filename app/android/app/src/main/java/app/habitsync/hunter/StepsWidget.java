package app.habitsync.hunter;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import java.util.concurrent.atomic.AtomicBoolean;

/** The slim steps widget: today's steps in a ring that closes at the goal, and the active minutes and kcal. It counts on while the app is closed. */
public class StepsWidget extends AppWidgetProvider {
    static final String ACTION_TICK = "app.habitsync.hunter.STEPS_TICK";

    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (intent != null && ACTION_TICK.equals(intent.getAction())) {
            StepsLive.arm(ctx, true);
            read(ctx);
        } else super.onReceive(ctx, intent);
    }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) {
        WidgetData.apply(ctx, m, ids, WidgetData.KIND_STEPS);
        StepsLive.arm(ctx, true);
        StepsService.start(ctx);
        read(ctx);
    }

    /** Health Connect answers a moment later: Android is asked to wait for it, eight seconds at most. */
    private void read(Context ctx) {
        final PendingResult wait = goAsync();
        final AtomicBoolean over = new AtomicBoolean();
        final Runnable done = () -> {
            if (wait != null && over.compareAndSet(false, true)) wait.finish();
        };
        new Handler(Looper.getMainLooper()).postDelayed(done, 8000);
        StepsLive.refresh(ctx.getApplicationContext(), done);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager m, int id, Bundle o) {
        WidgetData.apply(ctx, m, new int[] {id}, WidgetData.KIND_STEPS);
    }

    @Override
    public void onDeleted(Context ctx, int[] ids) {
        WidgetData.deleteFiles(ctx, ids);
    }

    @Override
    public void onDisabled(Context ctx) {
        StepsLive.arm(ctx, false);
    }
}
