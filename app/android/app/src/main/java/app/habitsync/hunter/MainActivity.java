package app.habitsync.hunter;

import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Display;
import android.view.MotionEvent;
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

    private static final int FAST_MS = 11000;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable slow = () -> speed(false);
    private boolean fast;

    // The fastest screen costs battery, so it is asked for only while a finger is at work and until the app has come to rest
    // (ten seconds after the last touch, U.REST_MS in ui-next.js). The mode never changes while something is still moving, which could be seen as a hitch.
    @Override
    public boolean dispatchTouchEvent(MotionEvent e) {
        int a = e.getActionMasked();
        if (a == MotionEvent.ACTION_DOWN || a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) fastestScreen();
        return super.dispatchTouchEvent(e);
    }

    private void fastestScreen() {
        main.removeCallbacks(slow);
        speed(true);
        main.postDelayed(slow, FAST_MS);
    }

    @Override
    public void onDestroy() {
        main.removeCallbacks(slow);
        super.onDestroy();
    }

    // Many phones hold a web app at 60 pictures a second although the screen can do 90 or 120. Ask for the fastest mode with the resolution
    // that is in use now, and give the choice back to the phone afterwards.
    private void speed(boolean on) {
        if (on == fast) return;
        fast = on;
        try {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.preferredDisplayModeId = 0;
            p.preferredRefreshRate = 0;
            if (on) {
                Display d = getWindowManager().getDefaultDisplay();
                Display.Mode now = d.getMode(), best = now;
                for (Display.Mode m : d.getSupportedModes()) {
                    if (m.getPhysicalWidth() == now.getPhysicalWidth() && m.getPhysicalHeight() == now.getPhysicalHeight()
                            && m.getRefreshRate() > best.getRefreshRate()) best = m;
                }
                p.preferredDisplayModeId = best.getModeId();
                p.preferredRefreshRate = best.getRefreshRate();
            }
            getWindow().setAttributes(p);
        } catch (Exception ignored) {
            // the screen keeps its own choice
        }
    }
}
