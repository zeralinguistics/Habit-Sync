package app.habitsync.hunter;

import android.os.Bundle;
import android.view.Display;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // the bridge to the home-screen widgets (HabitWidget in the web app)
        registerPlugin(HabitWidgetPlugin.class);
        // food logged in another app, read from Health Connect (FoodLink in the web app)
        registerPlugin(FoodLinkPlugin.class);
        super.onCreate(savedInstanceState);
        fastestScreen();
    }

    // Many phones hold a web app at 60 pictures a second although the screen can do 90 or 120. Ask for the fastest mode with the resolution
    // that is in use now; the phone still slows down by itself when nothing moves or when battery saver is on.
    private void fastestScreen() {
        try {
            Display d = getWindowManager().getDefaultDisplay();
            Display.Mode now = d.getMode(), best = now;
            for (Display.Mode m : d.getSupportedModes()) {
                if (m.getPhysicalWidth() == now.getPhysicalWidth() && m.getPhysicalHeight() == now.getPhysicalHeight()
                        && m.getRefreshRate() > best.getRefreshRate()) best = m;
            }
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.preferredDisplayModeId = best.getModeId();
            p.preferredRefreshRate = best.getRefreshRate();
            getWindow().setAttributes(p);
        } catch (Exception ignored) {
            // the screen keeps its own choice
        }
    }
}
