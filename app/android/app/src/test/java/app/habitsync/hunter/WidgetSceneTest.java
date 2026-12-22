package app.habitsync.hunter;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import android.app.Activity;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Matrix;
import android.view.View;
import android.view.ViewGroup;
import android.view.animation.Animation;
import android.view.animation.AnimationSet;
import android.view.animation.Transformation;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.RemoteViews;
import android.widget.ViewAnimator;
import android.widget.ViewFlipper;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;
import org.robolectric.annotation.Implements;
import org.robolectric.shadows.ShadowView;
import org.robolectric.shadows.ShadowViewGroup;

/** Runs the widgets through Android's own RemoteViews, ViewFlipper and animation code, the way a launcher does: the layers are there, in their place,
 *  each one is moving from the first moment, and from one frame to the next nothing jumps. The scenes in test/resources/scene are made by
 *  prototype/tools/widgets/fixture.js from sample data. Frames are saved to build/widget-frames so they can be looked at. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {33, 35}, qualifiers = "w411dp-h891dp-420dpi", application = android.app.Application.class, shadows = WidgetSceneTest.RealAnimator.class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class WidgetSceneTest {
    /** The simulator replaces ViewAnimator with a stub that never starts an animation. This empty one lets Android's own code run. */
    @Implements(ViewAnimator.class)
    public static class RealAnimator extends ShadowViewGroup {}

    static final String[] KINDS = {"streak", "week", "today", "ahead"};
    static final int FRAME = 16;
    Context ctx;
    JSONObject set;

    @Before
    public void store() throws Exception {
        ShadowView.setUseRealViewAnimations(true);
        ctx = RuntimeEnvironment.getApplication();
        set = new JSONObject(new String(bytes("scenes.json"), "UTF-8"));
        for (int i = 0; i < KINDS.length; i++) WidgetData.write(WidgetData.sceneFile(ctx, i + 1, "lit"), set.getJSONObject("scenes").getJSONObject(KINDS[i]).toString().getBytes("UTF-8"));
        JSONArray pics = set.getJSONArray("pictures");
        for (int i = 0; i < pics.length(); i++) WidgetData.write(WidgetData.picFile(ctx, pics.getString(i)), bytes(pics.getString(i) + ".img"));
        WidgetData.sp(ctx).edit().putString("day", WidgetData.todayKey(3)).putInt("dayStart", 3).putString("mood", "lit").putString("timeline", "[]").commit();
    }

    @After
    public void restore() {
        ShadowView.setUseRealViewAnimations(false);
    }

    byte[] bytes(String name) throws Exception {
        try (InputStream in = getClass().getResourceAsStream("/scene/" + name)) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[8192];
            int n;
            while ((n = in.read(b)) > 0) o.write(b, 0, n);
            return o.toByteArray();
        }
    }

    /** The widget on a home screen of its own size, as the launcher inflates it. */
    View show(int i) throws Exception {
        JSONObject sc = set.getJSONObject("scenes").getJSONObject(KINDS[i]);
        float dp = ctx.getResources().getDisplayMetrics().density;
        Activity a = Robolectric.buildActivity(Activity.class).setup().get();
        FrameLayout host = new FrameLayout(a);
        a.setContentView(host);
        RemoteViews v = WidgetData.build(ctx, i + 1, KINDS[i]);
        View w = v.apply(a, host);
        host.addView(w, new FrameLayout.LayoutParams((int) Math.round(sc.getDouble("w") * dp), (int) Math.round(sc.getDouble("h") * dp)));
        host.measure(View.MeasureSpec.makeMeasureSpec(1080, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(2000, View.MeasureSpec.EXACTLY));
        host.layout(0, 0, 1080, 2000);
        return w;
    }

    static void find(View v, List<ViewFlipper> out) {
        if (v instanceof ViewFlipper) out.add((ViewFlipper) v);
        if (v instanceof ViewGroup) for (int i = 0; i < ((ViewGroup) v).getChildCount(); i++) find(((ViewGroup) v).getChildAt(i), out);
    }

    @Test
    public void everyLayerIsInPlaceAndMovesFromTheStart() throws Exception {
        float dp = ctx.getResources().getDisplayMetrics().density;
        for (int i = 0; i < KINDS.length; i++) {
            View w = show(i);
            assertEquals(View.VISIBLE, w.findViewById(R.id.w_scene).getVisibility());
            assertEquals(View.GONE, w.findViewById(R.id.w_img).getVisibility());
            assertEquals(View.GONE, w.findViewById(R.id.w_stale).getVisibility());
            ImageView base = w.findViewById(R.id.w_base);
            assertEquals(KINDS[i] + ": the still picture is as wide as the widget", w.getWidth(), base.getWidth(), 2);
            JSONArray l = set.getJSONObject("scenes").getJSONObject(KINDS[i]).getJSONArray("layers");
            ViewGroup g = w.findViewById(R.id.w_layers);
            int want = 0;
            for (int k = 0; k < l.length(); k++) {
                JSONObject o = l.getJSONObject(k);
                if ("eyes".equals(o.getString("m"))) continue;
                View f = g.getChildAt(want++);
                ImageView im = f.findViewById(R.id.ws_img);
                assertNotNull(KINDS[i] + "/" + o.getString("m"), im.getDrawable());
                assertEquals(KINDS[i] + "/" + o.getString("m") + " width", o.getDouble("w") * dp, im.getWidth(), 2);
                assertEquals(KINDS[i] + "/" + o.getString("m") + " left", o.getDouble("x") * dp, f.getPaddingLeft(), 1);
                assertEquals(KINDS[i] + "/" + o.getString("m") + " top", o.getDouble("y") * dp, f.getPaddingTop(), 1);
            }
            assertEquals(KINDS[i] + ": every layer is there", want, g.getChildCount());
            List<ViewFlipper> fl = new ArrayList<>();
            find(g, fl);
            for (ViewFlipper f : fl) {
                assertNotNull(KINDS[i] + ": a layer that does not move", f.getChildAt(0).getAnimation());
                assertEquals(1, f.getChildCount());
            }
        }
    }

    /** At 60 frames a second for 14 seconds: how far each corner of each layer travels between two frames, and how much its opacity changes. */
    @Test
    public void nothingJumpsBetweenFrames() throws Exception {
        float dp = ctx.getResources().getDisplayMetrics().density;
        for (int i = 0; i < KINDS.length; i++) {
            View w = show(i);
            List<ViewFlipper> fl = new ArrayList<>();
            find(w.findViewById(R.id.w_layers), fl);
            for (ViewFlipper f : fl) {
                View c = f.getChildAt(0);
                Animation a = c.getAnimation();
                assertNotNull(KINDS[i] + ": a layer that does not move", a);
                a.initialize(c.getWidth(), c.getHeight(), f.getWidth(), f.getHeight());
                a.setStartTime(Animation.START_ON_FIRST_FRAME);
                float[] before = null;
                float alpha = 0, far = 0;
                long t0 = 100000;
                for (int k = 0; k < 14000 / FRAME; k++) {
                    Transformation t = new Transformation();
                    boolean more = a.getTransformation(t0 + (long) k * FRAME, t);
                    assertTrue(KINDS[i] + ": a motion that ends", more);
                    float[] p = {0, 0, c.getWidth(), 0, 0, c.getHeight(), c.getWidth(), c.getHeight()}, q = p.clone();
                    Matrix m = t.getMatrix();
                    m.mapPoints(q);
                    if (before != null) {
                        float worst = 0;
                        for (int j = 0; j < 8; j += 2) worst = Math.max(worst, (float) Math.hypot(q[j] - before[j], q[j + 1] - before[j + 1]));
                        // what cannot be seen cannot jump: weigh the step by how visible the layer is
                        float seen = Math.min(alpha, t.getAlpha());
                        boolean blink = f.getId() == R.id.ws_flip2;
                        if (!blink) assertTrue(KINDS[i] + ": a jump of " + worst / dp + " dp at " + k * FRAME + " ms (opacity " + seen + ")", worst * seen / dp < 4.5f);
                        assertTrue(KINDS[i] + ": opacity jumps from " + alpha + " to " + t.getAlpha() + " at " + k * FRAME + " ms", Math.abs(t.getAlpha() - alpha) < 0.06f);
                    }
                    for (int j = 0; j < 8; j += 2) far = Math.max(far, (float) Math.hypot(q[j] - p[j], q[j + 1] - p[j + 1]));
                    before = q;
                    alpha = t.getAlpha();
                }
                assertTrue(KINDS[i] + ": a layer that stands still", far / dp > 0.5f);
            }
        }
    }

    @Test
    public void yesterdayHoldsStillAndSaysSo() throws Exception {
        WidgetData.sp(ctx).edit().putString("day", "2020-01-01").commit();
        View w = show(2);
        assertEquals(View.VISIBLE, w.findViewById(R.id.w_stale).getVisibility());
        assertEquals(View.GONE, w.findViewById(R.id.w_water_btn).getVisibility());
        List<ViewFlipper> fl = new ArrayList<>();
        find(w, fl);
        assertEquals("nothing moves on yesterday's picture", 0, fl.size());
        assertEquals("the figure is still there", 2, ((ViewGroup) w.findViewById(R.id.w_layers)).getChildCount());
        save(w, "stale-today", 0);
    }

    @Test
    public void aWidgetWithNoSceneShowsTheEmptyPicture() {
        RemoteViews v = WidgetData.build(ctx, 99, "today");
        View w = v.apply(ctx, new FrameLayout(ctx));
        assertEquals(View.VISIBLE, w.findViewById(R.id.w_img).getVisibility());
        assertEquals(View.GONE, w.findViewById(R.id.w_scene).getVisibility());
    }

    @Test
    public void unusedPicturesAreRemovedAndUsedOnesStay() throws Exception {
        WidgetData.write(WidgetData.picFile(ctx, "b_old"), new byte[] {1});
        WidgetData.write(new File(ctx.getFilesDir(), "widget_3_lit_0.img"), new byte[] {1});
        WidgetData.prune(ctx, new JSONArray("[\"lit\"]"), new int[] {1, 2, 3, 4});
        assertEquals(set.getJSONArray("pictures").length(), WidgetData.pictures(ctx).size());
        assertTrue(!new File(ctx.getFilesDir(), "widget_3_lit_0.img").exists());
        WidgetData.prune(ctx, new JSONArray("[\"lit\"]"), new int[] {4});
        assertNotNull(WidgetData.loadScene(ctx, 4, "lit"));
        assertTrue(WidgetData.loadScene(ctx, 3, "lit") == null);
        assertTrue(WidgetData.pictures(ctx).size() < set.getJSONArray("pictures").length());
    }

    /** Three seconds of each widget as pictures, drawn by Android. Two of them a moment apart must differ: the motion really reaches the screen. */
    @Test
    public void whatIsDrawnMoves() throws Exception {
        StringBuilder same = new StringBuilder();
        for (int i = 0; i < KINDS.length; i++) {
            View w = show(i);
            Bitmap sheet = Bitmap.createBitmap(w.getWidth() / 2 * 4, w.getHeight() / 2 * 3, Bitmap.Config.ARGB_8888);
            Canvas c = new Canvas(sheet);
            Bitmap last = null;
            for (int k = 0; k < 12; k++) {
                Bitmap b = save(w, KINDS[i] + "-" + (k < 10 ? "0" : "") + k, 1000 + k * 250L);
                if (last != null && b.sameAs(last)) same.append(' ').append(KINDS[i]).append(k);
                last = b;
                c.drawBitmap(b, null, new android.graphics.Rect(k % 4 * (w.getWidth() / 2), k / 4 * (w.getHeight() / 2), (k % 4 + 1) * (w.getWidth() / 2), (k / 4 + 1) * (w.getHeight() / 2)), new android.graphics.Paint(android.graphics.Paint.FILTER_BITMAP_FLAG));
            }
            try (FileOutputStream out = new FileOutputStream(new File(dir(), "sheet-" + KINDS[i] + ".jpg"))) {
                sheet.compress(Bitmap.CompressFormat.JPEG, 72, out);
            }
        }
        assertEquals("frames that are the same as the one before (the sheets show them)", "", same.toString());
    }

    static File dir() {
        File d = new File("build/widget-frames/sdk" + android.os.Build.VERSION.SDK_INT);
        d.mkdirs();
        return d;
    }

    /** Puts every motion of the widget at the given moment after it began, as seen at the time the views draw with. */
    static void at(View w, long ms) {
        long now = w.getDrawingTime();
        List<ViewFlipper> fl = new ArrayList<>();
        find(w, fl);
        for (ViewFlipper f : fl) {
            Animation a = f.getChildAt(0).getAnimation();
            if (a == null) continue;
            List<Animation> parts = a instanceof AnimationSet ? ((AnimationSet) a).getAnimations() : java.util.Collections.singletonList(a);
            for (Animation p : parts) {
                long start = now - ms % (p.getStartOffset() + p.getDuration());
                p.setStartTime(start == Animation.START_ON_FIRST_FRAME ? start - 1 : start);
            }
        }
    }

    Bitmap save(View w, String name, long ms) throws Exception {
        at(w, ms);
        Bitmap b = Bitmap.createBitmap(w.getWidth(), w.getHeight(), Bitmap.Config.ARGB_8888);
        w.draw(new Canvas(b));
        try (FileOutputStream out = new FileOutputStream(new File(dir(), name + ".png"))) {
            b.compress(Bitmap.CompressFormat.PNG, 100, out);
        }
        return b;
    }
}
