package app.habitsync.hunter;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;

/** The look-ahead widget: recovery, strain and sleep, and what comes next (tomorrow, tonight, how the day ends). */
public class AheadWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) {
        WidgetData.apply(ctx, m, ids, WidgetData.KIND_AHEAD);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager m, int id, Bundle o) {
        WidgetData.apply(ctx, m, new int[] {id}, WidgetData.KIND_AHEAD);
    }

    @Override
    public void onDeleted(Context ctx, int[] ids) {
        WidgetData.deleteFiles(ctx, ids);
    }
}
