package app.habitsync.hunter;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Fires at the moments the mood of the day changes (and when the day turns over), and at least every three hours: the widgets and the pinned icon swap
 *  to the new scene, even while the app is closed. It is the widgets' only refresh (they have no updatePeriodMillis), and it arms itself again.
 *  It only reads what the app stored; it never needs the app to be running. */
public class MoodReceiver extends BroadcastReceiver {
    static final String ACTION = "app.habitsync.hunter.MOOD_TICK";

    @Override
    public void onReceive(Context ctx, Intent intent) {
        try {
            WidgetData.refresh(ctx);
        } catch (Throwable t) {
            // a missed swap is corrected by the next visit to the app; the alarm is armed again
            WidgetData.scheduleNext(ctx);
        }
    }
}
