package app.habitsync.hunter;

import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

/**
 * 0.18: a quick-settings tile. One tap adds 250 ml of water, queued exactly like the widget's button (WidgetData.addWater) and counted once
 * when the app next opens. The tile says how much is waiting.
 */
public class WaterTile extends TileService {
    @Override
    public void onStartListening() {
        super.onStartListening();
        show();
    }

    @Override
    public void onClick() {
        super.onClick();
        WidgetData.addWater(this, 250);
        show();
    }

    private void show() {
        try {
            Tile t = getQsTile();
            if (t == null) return;
            int ml = WidgetData.sp(this).getInt("pendingWater", 0);
            t.setState(Tile.STATE_ACTIVE);
            t.setLabel(getString(R.string.tile_water));
            if (Build.VERSION.SDK_INT >= 29) t.setSubtitle(ml > 0 ? "+" + ml + " ml waiting" : "+250 ml");
            t.updateTile();
        } catch (Exception ignored) {
            // the tile keeps its last look
        }
    }
}
