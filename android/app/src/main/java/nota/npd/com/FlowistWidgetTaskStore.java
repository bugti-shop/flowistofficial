package nota.npd.com;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * SharedPreferences-backed store for the home-screen Tasks widget.
 *
 * The React app pushes the full task list (id, text, ring color, folder,
 * done flag), the folder list and the app theme through WidgetBridgePlugin.
 * The native RemoteViews factory reads everything directly, so the widget
 * renders, scrolls and updates with the app fully closed.
 *
 * Ring taps in the widget mark tasks completed HERE (never opening the app);
 * the app consumes those pending ids on next launch/resume and applies them
 * to its real storage, keeping both sides identical.
 *
 * Widget refreshes are debounced: rapid task changes (e.g. adding many tasks
 * in a row from the launcher sheet) coalesce into a single update instead of
 * rebuilding the widget on every keystroke, which previously froze the
 * launcher.
 */
public final class FlowistWidgetTaskStore {

    private static final String PREFS = "flowist_widget_tasks";
    private static final String KEY_TASKS = "tasks_json";
    private static final String KEY_COMPLETED = "completed_ids_json";
    private static final String KEY_FOLDERS = "folders_json";
    private static final String KEY_DARK = "dark_theme";
    private static final String KEY_SELECTED_FOLDER = "selected_folder";
    private static final String KEY_SECTIONS = "sections_json";
    private static final String KEY_COMPLETED_OPEN_PREFIX = "completed_open_";
    private static final long NOTIFY_DEBOUNCE_MS = 250;

    private FlowistWidgetTaskStore() {}

    public static class WidgetTask {
        public String id;
        public String text;
        public String color;
        public String folderId;
        public String sectionId;
        public boolean done;
        public double goalCurrent, goalTarget;
        public boolean hasGoal() { return Double.isFinite(goalCurrent) && Double.isFinite(goalTarget) && goalCurrent >= 0 && goalTarget > 0; }
    }

    public static class WidgetSection {
        public String id;
        public String name;
        public String color;
        /** Empty = global section shown in every folder. */
        public String folderId;
    }

    public static class WidgetFolder {
        public String id;
        public String name;
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static synchronized void setTasks(Context c, JSONArray tasks, JSONArray folders, JSONArray sections, boolean dark) {
        // Never resurrect a pending widget completion as an open task while
        // another WebView is still reconciling it.
        List<String> pending = consumeCompleted(c);
        JSONArray normalized = new JSONArray();
        for (int i = 0; i < tasks.length(); i++) {
            JSONObject task = tasks.optJSONObject(i);
            if (task == null) continue;
            if (pending.contains(task.optString("id"))) {
                try { task.put("done", true); } catch (JSONException ignored) {}
            }
            normalized.put(task);
        }
        prefs(c).edit()
                .putString(KEY_TASKS, normalized.toString())
                .putString(KEY_FOLDERS, folders != null ? folders.toString() : "[]")
                .putString(KEY_SECTIONS, sections != null ? sections.toString() : "[]")
                .putBoolean(KEY_DARK, dark)
                .apply();
        FlowistTaskPressure.prune(c, normalized);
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
                t.folderId = o.optString("folderId", "");
                t.sectionId = o.optString("sectionId", "");
                t.done = o.optBoolean("done", false);
                JSONObject goal = o.optJSONObject("goal");
                if (goal != null) {
                    t.goalCurrent = goal.optDouble("current", -1);
                    t.goalTarget = goal.optDouble("target", 0);
                }
                out.add(t);
            }
        } catch (JSONException ignored) {}
        return out;
    }

    public static List<WidgetFolder> getFolders(Context c) {
        List<WidgetFolder> out = new ArrayList<>();
        try {
            JSONArray arr = new JSONArray(prefs(c).getString(KEY_FOLDERS, "[]"));
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                WidgetFolder f = new WidgetFolder();
                f.id = o.optString("id");
                f.name = o.optString("name");
                if (f.id != null && !f.id.isEmpty()) out.add(f);
            }
        } catch (JSONException ignored) {}
        return out;
    }

    public static List<WidgetSection> getSections(Context c) {
        List<WidgetSection> out = new ArrayList<>();
        try {
            JSONArray arr = new JSONArray(prefs(c).getString(KEY_SECTIONS, "[]"));
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                WidgetSection s = new WidgetSection();
                s.id = o.optString("id");
                s.name = o.optString("name");
                s.color = o.optString("color", "#94a3b8");
                s.folderId = o.optString("folderId", "");
                if (s.id != null && !s.id.isEmpty()) out.add(s);
            }
        } catch (JSONException ignored) {}
        return out;
    }

    public static boolean isDark(Context c) {
        return prefs(c).getBoolean(KEY_DARK, true);
    }

    /** Empty string = Inbox (tasks with no folder). */
    public static String getSelectedFolder(Context c) {
        return prefs(c).getString(KEY_SELECTED_FOLDER, "");
    }

    /** Selected folder, falling back to Inbox when that folder was deleted in the app. */
    public static String resolveSelectedFolder(Context c) {
        String selected = getSelectedFolder(c);
        if (selected.isEmpty()) return "";
        for (WidgetFolder f : getFolders(c)) if (f.id.equals(selected)) return selected;
        return "";
    }

    public static void setSelectedFolder(Context c, String folderId) {
        prefs(c).edit().putString(KEY_SELECTED_FOLDER, folderId == null ? "" : folderId).apply();
    }

    /** Completed section is collapsed (hidden) by default; the header toggles it. */
    public static boolean isCompletedOpen(Context c, int widgetId) {
        return prefs(c).getBoolean(KEY_COMPLETED_OPEN_PREFIX + widgetId, false);
    }

    public static void setCompletedOpen(Context c, int widgetId, boolean open) {
        prefs(c).edit().putBoolean(KEY_COMPLETED_OPEN_PREFIX + widgetId, open).apply();
    }

    /** Row height (dp) computed from the widget's real size so 5 rows fit exactly. */
    public static int getRowHeightDp(Context c, int widgetId) {
        return prefs(c).getInt("row_height_" + widgetId, 44);
    }

    public static void setRowHeightDp(Context c, int widgetId, int dp) {
        prefs(c).edit().putInt("row_height_" + widgetId, dp).apply();
    }

    /**
     * Mark a task completed from the widget: move it into the Completed
     * section instantly and queue the id for the app to apply to storage.
     */
    public static synchronized void markCompleted(Context c, String id) {
        try {
            JSONArray done = new JSONArray(prefs(c).getString(KEY_COMPLETED, "[]"));
            boolean exists = false;
            for (int i = 0; i < done.length(); i++) if (id.equals(done.optString(i))) exists = true;
            if (!exists) done.put(id);
            JSONArray arr = new JSONArray(prefs(c).getString(KEY_TASKS, "[]"));
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                if (id.equals(o.optString("id"))) o.put("done", true);
            }
            prefs(c).edit()
                    .putString(KEY_COMPLETED, done.toString())
                    .putString(KEY_TASKS, arr.toString())
                    .apply();
            FlowistTaskPressure.prune(c, arr);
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
        prefs(c).edit().putString(KEY_COMPLETED, new JSONArray(done).toString()).apply();
    }

    private static final Handler handler = new Handler(Looper.getMainLooper());
    private static Runnable pendingNotify;

    /**
     * Debounced widget refresh. Rapid successive changes collapse into one
     * update so the launcher process is never flooded with rebuilds.
     */
    public static void notifyWidgets(Context c) {
        if (pendingNotify != null) handler.removeCallbacks(pendingNotify);
        final Context app = c.getApplicationContext();
        pendingNotify = () -> {
            AppWidgetManager mgr = AppWidgetManager.getInstance(app);
            int[] ids = mgr.getAppWidgetIds(new ComponentName(app, FlowistTasksWidgetProvider.class));
            for (int id : ids) FlowistTasksWidgetProvider.updateWidget(app, mgr, id);
            FlowistSingleWidgetProvider.refreshAll(app);
        };
        handler.postDelayed(pendingNotify, NOTIFY_DEBOUNCE_MS);
    }
}
