package app.habitsync.hunter;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** After a restart of the phone or an update of the app, live steps go on by themselves, and the widgets are drawn again and their refresh alarm armed
 *  (alarms do not survive a restart, and the widgets no longer refresh on their own). */
public class StepsStart extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String a = i == null ? null : i.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(a) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) return;
        StepsService.start(c);
        try {
            WidgetData.restart(c);
        } catch (Throwable t) {
            // the next visit to the app draws them
        }
    }
}
