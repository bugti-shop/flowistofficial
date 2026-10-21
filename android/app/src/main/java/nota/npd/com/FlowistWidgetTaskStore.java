package nota.npd.com;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * SharedPreferences-backed store for the home-screen Tasks widget.
 *
 * The React app pushes the visible task list (id, text, ring color) through
 * WidgetBridgePlugin. The native RemoteViews factory reads it directly, so
 * the widget renders and updates with the app fully closed.
 *
 * Ring taps in the widget mark tasks completed HERE (never opening the app);
 * the app consumes those pending ids on next launch/resume and applies them
 * to its real storage, keeping both sides identical.
 */
public final class FlowistWidgetTaskStore {

    private static final String PREFS = "flowist_widget_tasks";
    private static final String KEY_TASKS = "tasks_json";
    private static final String KEY_COMPLETED = "completed_ids_json";

    private FlowistWidgetTaskStore() {}

    public static class WidgetTask {
        public String id;
        public String text;
        public String color;
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static synchronized void setTasks(Context c, JSONArray tasks) {
        // Never resurrect a completion while another WebView is reconciling.
        List<String> pending = consumeCompleted(c);
        JSONArray visible = new JSONArray();
        for (int i = 0; i < tasks.length(); i++) {
            JSONObject task = tasks.optJSONObject(i);
            if (task != null && !pending.contains(task.optString("id"))) visible.put(task);
        }
        prefs(c).edit().putString(KEY_TASKS, visible.toString()).commit();
        notifyWidgets(c);
    }

    public static List<WidgetTask> getTasks(Context c) {
        List<WidgetTask> out = new ArrayList<>();
        try {
            JSONArray arr = new JSONArray(prefs(c).getString(KEY_TASKS, "[]"));
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                WidgetTask t = new WidgetTask();
                t.id = o.optString("id");
                t.text = o.optString("text");
                t.color = o.optString("color", "#94a3b8");
                out.add(t);
            }
        } catch (JSONException ignored) {}
        return out;
    }

    /** Mark a task completed from the widget: hide the row instantly and queue the id for the app. */
    public static synchronized void markCompleted(Context c, String id) {
        try {
            JSONArray done = new JSONArray(prefs(c).getString(KEY_COMPLETED, "[]"));
            boolean exists = false;
            for (int i = 0; i < done.length(); i++) if (id.equals(done.optString(i))) exists = true;
            if (!exists) done.put(id);
            JSONArray arr = new JSONArray(prefs(c).getString(KEY_TASKS, "[]"));
            JSONArray next = new JSONArray();
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                if (!id.equals(o.optString("id"))) next.put(o);
            }
            prefs(c).edit()
                    .putString(KEY_COMPLETED, done.toString())
                    .putString(KEY_TASKS, next.toString())
                    .commit();
        } catch (JSONException ignored) {}
        notifyWidgets(c);
        c.sendBroadcast(new android.content.Intent(WidgetBridgePlugin.ACTION_CHANGED).setPackage(c.getPackageName()));
    }

    /** Returns and clears the ids completed from the widget, for the app to apply to real storage. */
    public static List<String> consumeCompleted(Context c) {
        List<String> out = new ArrayList<>();
        try {
            JSONArray arr = new JSONArray(prefs(c).getString(KEY_COMPLETED, "[]"));
            for (int i = 0; i < arr.length(); i++) out.add(arr.optString(i));
        } catch (JSONException ignored) {}
        return out;
    }

    public static synchronized void acknowledgeCompleted(Context c, JSONArray ids) {
        List<String> done = consumeCompleted(c);
        for (int i = 0; i < ids.length(); i++) done.remove(ids.optString(i));
        prefs(c).edit().putString(KEY_COMPLETED, new JSONArray(done).toString()).commit();
    }

    public static void notifyWidgets(Context c) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(c);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(c, FlowistTasksWidgetProvider.class));
        for (int id : ids) FlowistTasksWidgetProvider.updateWidget(c, mgr, id);
    }
}
