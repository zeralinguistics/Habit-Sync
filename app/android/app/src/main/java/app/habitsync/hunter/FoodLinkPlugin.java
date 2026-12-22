package app.habitsync.hunter;

import android.content.Context;
import android.content.pm.PackageManager;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.ReadRecordsRequestUsingFilters;
import android.health.connect.ReadRecordsResponse;
import android.health.connect.TimeInstantRangeFilter;
import android.health.connect.datatypes.NutritionRecord;
import android.health.connect.datatypes.units.Energy;
import android.health.connect.datatypes.units.Mass;
import android.os.Build;
import android.os.OutcomeReceiver;
import androidx.annotation.RequiresApi;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.time.Instant;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Reads the food another app (a calorie counter) has put into Health Connect. Read-only, on the phone, and only when it is asked to.
 *  It uses Android's own Health Connect, which is part of the system from Android 14 on, so it needs no library. */
@CapacitorPlugin(name = "FoodLink", permissions = { @Permission(alias = "food", strings = { "android.permission.health.READ_NUTRITION" }) })
public class FoodLinkPlugin extends Plugin {
    private static final int MAX = 1500;
    private final ExecutorService bg = Executors.newSingleThreadExecutor();

    private HealthConnectManager manager() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) return null;
        return getContext().getSystemService(HealthConnectManager.class);
    }

    private JSObject state() {
        JSObject r = new JSObject();
        boolean ok = Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE && manager() != null;
        r.put("supported", ok);
        r.put("granted", ok && getContext().checkSelfPermission("android.permission.health.READ_NUTRITION") == PackageManager.PERMISSION_GRANTED);
        return r;
    }

    @PluginMethod
    public void status(PluginCall call) {
        try {
            call.resolve(state());
        } catch (Throwable t) {
            call.reject(String.valueOf(t));
        }
    }

    /** Android's own permission screen, only when it is still needed. */
    @PluginMethod
    public void connect(PluginCall call) {
        try {
            JSObject s = state();
            if (!s.getBoolean("supported", false) || s.getBoolean("granted", false)) call.resolve(s);
            else requestPermissionForAlias("food", call, "asked");
        } catch (Throwable t) {
            call.reject(String.valueOf(t));
        }
    }

    @PermissionCallback
    private void asked(PluginCall call) {
        if (call != null) call.resolve(state());
    }

    /** {from, to} in milliseconds: every food in that time, oldest first. All amounts in grams, energy in kcal. */
    @PluginMethod
    public void read(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE || manager() == null) {
                call.reject("unsupported");
                return;
            }
            Long from = call.getLong("from"), to = call.getLong("to");
            if (from == null || to == null || to <= from) {
                call.reject("from and to are needed");
                return;
            }
            page(call, manager(), Instant.ofEpochMilli(from), Instant.ofEpochMilli(to), -1, new JSArray());
        } catch (Throwable t) {
            call.reject(String.valueOf(t));
        }
    }

    @RequiresApi(Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
    private void page(final PluginCall call, final HealthConnectManager m, final Instant from, final Instant to, long token, final JSArray out) {
        ReadRecordsRequestUsingFilters.Builder<NutritionRecord> b = new ReadRecordsRequestUsingFilters.Builder<>(NutritionRecord.class)
            .setTimeRangeFilter(new TimeInstantRangeFilter.Builder().setStartTime(from).setEndTime(to).build())
            .setPageSize(500);
        // the order travels inside the page token, so Android refuses both at once
        if (token != -1) b.setPageToken(token);
        else b.setAscending(true);
        m.readRecords(b.build(), bg, new OutcomeReceiver<ReadRecordsResponse<NutritionRecord>, HealthConnectException>() {
            @Override
            public void onResult(ReadRecordsResponse<NutritionRecord> res) {
                try {
                    for (NutritionRecord r : res.getRecords()) if (out.length() < MAX) out.put(one(r));
                    long next = res.getNextPageToken();
                    if (next != -1 && out.length() < MAX) {
                        page(call, m, from, to, next, out);
                        return;
                    }
                    JSObject o = new JSObject();
                    o.put("foods", out);
                    call.resolve(o);
                } catch (Throwable t) {
                    call.reject(String.valueOf(t));
                }
            }

            @Override
            public void onError(HealthConnectException e) {
                call.reject(String.valueOf(e.getMessage()), String.valueOf(e.getErrorCode()));
            }
        });
    }

    @RequiresApi(Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
    private JSObject one(NutritionRecord r) {
        JSObject o = new JSObject(), n = new JSObject();
        String pkg = r.getMetadata().getDataOrigin().getPackageName();
        o.put("id", r.getMetadata().getId());
        o.put("pkg", pkg);
        o.put("app", label(pkg));
        o.put("t", r.getStartTime().toEpochMilli());
        o.put("meal", r.getMealType());
        if (r.getMealName() != null) o.put("name", r.getMealName());
        Energy e = r.getEnergy();
        if (e != null) n.put("k", e.getInCalories() / 1000.0); // Android counts small calories
        put(n, "p", r.getProtein());
        put(n, "c", r.getTotalCarbohydrate());
        put(n, "f", r.getTotalFat());
        put(n, "fi", r.getDietaryFiber());
        put(n, "su", r.getSugar());
        put(n, "sf", r.getSaturatedFat());
        put(n, "ch", r.getCholesterol());
        put(n, "na", r.getSodium());
        put(n, "kk", r.getPotassium());
        put(n, "ca", r.getCalcium());
        put(n, "fe", r.getIron());
        put(n, "mg", r.getMagnesium());
        put(n, "zn", r.getZinc());
        put(n, "ph", r.getPhosphorus());
        put(n, "va", r.getVitaminA());
        put(n, "vc", r.getVitaminC());
        put(n, "vd", r.getVitaminD());
        put(n, "ve", r.getVitaminE());
        put(n, "vk", r.getVitaminK());
        put(n, "b1", r.getThiamin());
        put(n, "b2", r.getRiboflavin());
        put(n, "b3", r.getNiacin());
        put(n, "b6", r.getVitaminB6());
        put(n, "fo", r.getFolate());
        o.put("n", n);
        return o;
    }

    @RequiresApi(Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
    private static void put(JSObject n, String k, Mass m) {
        if (m != null && m.getInGrams() > 0) n.put(k, m.getInGrams());
    }

    /** The name the owner knows the app by. */
    private String label(String pkg) {
        try {
            Context c = getContext();
            PackageManager pm = c.getPackageManager();
            return String.valueOf(pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)));
        } catch (Throwable t) {
            return "";
        }
    }

    @Override
    protected void handleOnDestroy() {
        bg.shutdown();
        super.handleOnDestroy();
    }
}
