package nota.npd.com;

import android.content.ComponentName;
import android.content.Context;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;

@CapacitorPlugin(name = "FlowistLauncherIcon")
public class LauncherIconPlugin extends Plugin {
    private static final String PREFIX = ".ThemeIcon_";

    @PluginMethod public void setThemeIcon(PluginCall call) {
        String theme = call.getString("theme");
        if (theme == null || !theme.matches("[a-z]+(?:-[a-z]+)*")) {
            call.reject("Unknown theme"); return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                Context context = getContext();
                PackageManager pm = context.getPackageManager();
                String packageName = context.getPackageName();
                String target = packageName + PREFIX + theme.replace('-', '_');
                // Validate against installed declarations, never enable arbitrary components.
                List<ComponentName> aliases = new ArrayList<>();
                ActivityInfo[] activities = pm.getPackageInfo(packageName,
                        PackageManager.GET_ACTIVITIES | PackageManager.MATCH_DISABLED_COMPONENTS).activities;
                if (activities != null) for (ActivityInfo info : activities) {
                    if (info.name.startsWith(packageName + PREFIX)) aliases.add(new ComponentName(packageName, info.name));
                }
                ComponentName chosen = new ComponentName(packageName, target);
                if (!aliases.contains(chosen)) { call.reject("Theme icon is not bundled"); return; }
                if (Build.VERSION.SDK_INT >= 33) {
                    List<PackageManager.ComponentEnabledSetting> changes = new ArrayList<>();
                    for (ComponentName alias : aliases) changes.add(new PackageManager.ComponentEnabledSetting(alias,
                            alias.equals(chosen) ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                            PackageManager.DONT_KILL_APP));
                    pm.setComponentEnabledSettings(changes);
                } else {
                    // Enable first so failure never leaves the app without a launcher entry.
                    pm.setComponentEnabledSetting(chosen, PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
                    for (ComponentName alias : aliases) if (!alias.equals(chosen))
                        pm.setComponentEnabledSetting(alias, PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
                }
                context.getSharedPreferences("flowist_widget_appearance", Context.MODE_PRIVATE).edit().putString("logoTheme", theme).apply();
                android.appwidget.AppWidgetManager mgr = android.appwidget.AppWidgetManager.getInstance(context);
                for (int id : mgr.getAppWidgetIds(new ComponentName(context, FlowistTasksWidgetProvider.class)))
                    FlowistTasksWidgetProvider.updateWidget(context, mgr, id);
                for (int id : mgr.getAppWidgetIds(new ComponentName(context, FlowistNotesWidgetProvider.class)))
                    FlowistCollectionWidgetProvider.updateWidget(context, mgr, id, false);
                for (int id : mgr.getAppWidgetIds(new ComponentName(context, FlowistHabitsWidgetProvider.class)))
                    FlowistCollectionWidgetProvider.updateWidget(context, mgr, id, true);
                call.resolve();
            } catch (Exception error) { call.reject("The launcher could not change the icon", error); }
        });
    }

    static int widgetLogoResource(Context context) {
        String theme = context.getSharedPreferences("flowist_widget_appearance", Context.MODE_PRIVATE).getString("logoTheme", "crimson");
        if (theme == null || !theme.matches("[a-z]+(?:-[a-z]+)*")) theme = "crimson";
        int resource = context.getResources().getIdentifier("flowist_widget_logo_" + theme.replace('-', '_'), "drawable", context.getPackageName());
        return resource != 0 ? resource : R.drawable.flowist_widget_logo_crimson;
    }

    static int logoResource(Context context) {
        String theme = context.getSharedPreferences("flowist_widget_appearance", Context.MODE_PRIVATE).getString("logoTheme", "crimson");
        if (theme == null || !theme.matches("[a-z]+(?:-[a-z]+)*")) theme = "crimson";
        int resource = context.getResources().getIdentifier("flowist_theme_" + theme.replace('-', '_'), "mipmap", context.getPackageName());
        // Decode a raster for notification large icons too, not an adaptive XML.
        int bitmap = context.getResources().getIdentifier("flowist_logo_" + theme.replace('-', '_'), "drawable", context.getPackageName());
        return bitmap != 0 ? bitmap : (resource != 0 ? resource : R.drawable.flowist_logo_68);
    }
}