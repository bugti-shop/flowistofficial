package nota.npd.com;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/** Selected-item widgets are additional widgets; collection widgets remain unchanged. */
public abstract class FlowistSingleWidgetProvider extends AppWidgetProvider {
    static final String ACTION = "nota.npd.com.action.SINGLE_WIDGET_ITEM";
    static final String PREFS = "flowist_single_widgets";
    abstract String kind();
    static String selection(Context c, int id) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("item_" + id, "");
    }
    static String kindFor(Class<?> type) {
        if (type == FlowistSingleTaskWidgetProvider.class) return "tasks";
        if (type == FlowistSingleHabitWidgetProvider.class) return "habits";
        if (type == FlowistSingleNoteWidgetProvider.class) return "notes";
        if (type == FlowistAddNoteWidgetProvider.class) return "add_notes";
        if (type == FlowistAddHabitWidgetProvider.class) return "add_habits";
        return "add_tasks";
    }
    static void refreshAll(Context c) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(c);
        for (Class<?> type : new Class<?>[]{FlowistSingleTaskWidgetProvider.class, FlowistSingleHabitWidgetProvider.class,
                FlowistSingleNoteWidgetProvider.class, FlowistAddTaskWidgetProvider.class, FlowistAddNoteWidgetProvider.class, FlowistAddHabitWidgetProvider.class}) {
            for (int id : mgr.getAppWidgetIds(new ComponentName(c, type))) update(c, mgr, id, kindFor(type));
        }
    }
    @Override public void onUpdate(Context c, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) update(c, mgr, id, kind());
        QuickAddWarmup.warm(c);
    }
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager mgr, int id, Bundle options) { update(c, mgr, id, kind()); }
    @Override public void onDeleted(Context c, int[] ids) {
        android.content.SharedPreferences.Editor edit = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit();
        for (int id : ids) edit.remove("item_" + id);
        edit.apply();
    }
    static JSONObject item(Context c, String kind, String id) {
        JSONArray values = FlowistCollectionWidgetStore.array(c, kind);
        for (int i = 0; i < values.length(); i++) {
            JSONObject v = values.optJSONObject(i);
            if (v != null && id.equals(v.optString("id"))) return v;
        }
        return null;
    }
    static JSONObject today(JSONObject habit) {
        // Resolve date on repaint, not the date of the last app snapshot.
        String date = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(new java.util.Date());
        JSONArray days = habit.optJSONArray("days");
        for (int i = 0; days != null && i < days.length(); i++) {
            JSONObject day = days.optJSONObject(i);
            if (day != null && date.equals(day.optString("date"))) return day;
        }
        return null;
    }
    static void update(Context c, AppWidgetManager mgr, int widgetId, String kind) {
        boolean add = kind.startsWith("add_");
        RemoteViews v = new RemoteViews(c.getPackageName(), add ? R.layout.widget_single_add
                : "tasks".equals(kind) ? R.layout.widget_single_task
                : "habits".equals(kind) ? R.layout.widget_single_habit : R.layout.widget_single_note);
        if (add) {
            v.setImageViewBitmap(R.id.single_artwork, WidgetAddArtwork.render(c, kind));
            int title = "add_notes".equals(kind) ? R.string.widget_add_note_title
                    : "add_habits".equals(kind) ? R.string.widget_add_habit_title : R.string.widget_add_task_title;
            v.setContentDescription(R.id.single_artwork, c.getString(title));
            String target = "add_notes".equals(kind) ? "notes" : "add_habits".equals(kind) ? "habits" : "tasks";
            v.setOnClickPendingIntent(R.id.single_artwork, activity(c, widgetId, launch(c, widgetId, target, null)));
            mgr.updateAppWidget(widgetId, v); return;
        }
        boolean dark = FlowistCollectionWidgetStore.prefs(c).getBoolean("dark", FlowistWidgetTaskStore.isDark(c));
        int text = c.getColor(dark ? R.color.widget_text : R.color.widget_text_light);
        int muted = c.getColor(dark ? R.color.widget_muted : R.color.widget_muted_light);
        String background = c.getSharedPreferences("flowist_widget_appearance", Context.MODE_PRIVATE).getString("background", null);
        int bg = c.getColor(dark ? R.color.widget_background : R.color.launch_background);
        try { if (background != null) bg = Color.parseColor(background); } catch (Exception ignored) {}
        v.setInt(R.id.single_root, "setBackgroundColor", bg);
        v.setTextColor(R.id.single_title, text);
        v.setImageViewResource(R.id.single_logo, LauncherIconPlugin.widgetLogoResource(c));
        String selected = selection(c, widgetId);
        Intent choose = new Intent(c, WidgetItemPickerActivity.class).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId)
                .setData(Uri.parse("flowist-widget:select/" + widgetId)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        v.setOnClickPendingIntent(R.id.single_logo, activity(c, widgetId, choose));
        v.setContentDescription(R.id.single_logo, c.getString(R.string.widget_change_item));
        if ("tasks".equals(kind)) {
            FlowistWidgetTaskStore.WidgetTask task = null;
            for (FlowistWidgetTaskStore.WidgetTask t : FlowistWidgetTaskStore.getTasks(c)) if (selected.equals(t.id)) task = t;
            v.setViewVisibility(R.id.single_ring, task == null ? View.GONE : View.VISIBLE);
            v.setViewVisibility(R.id.single_goal, task != null && task.hasGoal() ? View.VISIBLE : View.GONE);
            v.setTextViewText(R.id.single_title, task == null ? c.getString(R.string.widget_choose_task) : task.text);
            if (task != null) {
                FlowistTasksWidgetService.Factory painter = new FlowistTasksWidgetService.Factory(c, widgetId);
                v.setImageViewBitmap(R.id.single_ring, painter.ringBitmap(task.color, task.done));
                v.setContentDescription(R.id.single_ring, c.getString(R.string.widget_complete_task));
                v.setOnClickPendingIntent(R.id.single_ring, task.done ? activity(c, widgetId, launch(c, widgetId, kind, task.id))
                        : taskAction(c, widgetId, task.id, "complete"));
                if (task.hasGoal()) {
                    int color = muted; try { color = Color.parseColor(task.color); } catch (Exception ignored) {}
                    v.setImageViewBitmap(R.id.single_goal, WidgetGoalArtwork.dial(c, 56, task.goalCurrent, task.goalTarget, "", color));
                    v.setContentDescription(R.id.single_goal, "Goal progress " + task.goalCurrent + "/" + task.goalTarget);
                    v.setOnClickPendingIntent(R.id.single_goal, taskAction(c, widgetId, task.id, "goal"));
                }
                v.setOnClickPendingIntent(R.id.single_title, activity(c, widgetId, launch(c, widgetId, kind, task.id)));
            } else v.setOnClickPendingIntent(R.id.single_root, activity(c, widgetId, choose));
        } else {
            JSONObject item = item(c, kind, selected);
            v.setTextViewText(R.id.single_title, item == null ? c.getString("habits".equals(kind) ? R.string.widget_choose_habit : R.string.widget_choose_note) : item.optString("title"));
            if ("notes".equals(kind)) {
                v.setTextColor(R.id.single_preview, muted);
                v.setTextViewText(R.id.single_preview, item == null ? "" : item.optString("preview"));
                v.setOnClickPendingIntent(R.id.single_root, activity(c, widgetId, item == null ? choose : launch(c, widgetId, kind, selected)));
            } else {
                v.setViewVisibility(R.id.single_goal, item == null ? View.GONE : View.VISIBLE);
                v.setTextViewText(R.id.single_emoji, item == null ? "" : item.optString("emoji"));
                if (item != null) {
                    JSONObject day = today(item);
                    double target = item.optDouble("goalAmount", 1);
                    double current = day == null ? 0 : day.optDouble("amount", day.optBoolean("done") ? target : 0);
                    v.setImageViewBitmap(R.id.single_goal, WidgetGoalArtwork.dial(c, 72, current, target, item.optString("goalUnit"), WidgetBridgePlugin.accentColor(c)));
                    Intent check = new Intent(c, FlowistSingleHabitWidgetProvider.class).setAction(ACTION)
                            .setData(Uri.parse("flowist-widget:habit-check/" + widgetId)).putExtra("item_id", selected)
                            .putExtra("date", day == null ? "" : day.optString("date"));
                    v.setOnClickPendingIntent(R.id.single_goal, day == null || day.optBoolean("disabled")
                            ? activity(c, widgetId, launch(c, widgetId, kind, selected)) : PendingIntent.getBroadcast(c, widgetId, check, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
                    v.setContentDescription(R.id.single_goal, item.optString("title") + ", " + current + "/" + target + " " + item.optString("goalUnit") + ", Check in");
                    v.setOnClickPendingIntent(R.id.single_root, activity(c, widgetId, launch(c, widgetId, kind, selected)));
                } else v.setOnClickPendingIntent(R.id.single_root, activity(c, widgetId, choose));
            }
        }
        mgr.updateAppWidget(widgetId, v);
    }
    static PendingIntent taskAction(Context c, int widgetId, String id, String target) {
        Intent intent = new Intent(c, FlowistTasksWidgetProvider.class).setAction(FlowistTasksWidgetProvider.ACTION_ITEM)
                .setData(Uri.parse("flowist-widget:single-task/" + widgetId + "/" + target))
                .putExtra(FlowistTasksWidgetProvider.EXTRA_TASK_ID, id).putExtra(FlowistTasksWidgetProvider.EXTRA_TARGET, target);
        return PendingIntent.getBroadcast(c, widgetId, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    static PendingIntent activity(Context c, int id, Intent intent) {
        return PendingIntent.getActivity(c, id, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    static Intent launch(Context c, int widgetId, String kind, String itemId) {
        Intent intent = new Intent(c, QuickAddOverlayActivity.class).setAction("nota.npd.com.action.SINGLE_OVERLAY")
                .setData(Uri.parse("flowist-widget:single-overlay/" + widgetId + "/" + (itemId == null ? "add" : Uri.encode(itemId))))
                .putExtra("widget_kind", kind).putExtra("widget_id", widgetId)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_NO_ANIMATION);
        if ("tasks".equals(kind)) intent.putExtra(FlowistTasksWidgetProvider.EXTRA_TASK_ID, itemId);
        else intent.putExtra("item_id", itemId);
        return intent;
    }
    @Override public void onReceive(Context c, Intent intent) {
        super.onReceive(c, intent);
        if (ACTION.equals(intent.getAction()) && "habits".equals(kind())) {
            String id = intent.getStringExtra("item_id"), date = intent.getStringExtra("date");
            if (id == null || date == null) return;
            JSONObject habit = item(c, "habits", id);
            if (habit != null && "amount".equals(habit.optString("goalType"))) {
                try { c.startActivity(launch(c, -1, "habits", id).putExtra("goal_quantity", true).putExtra("habit_date", date)); } catch (Exception ignored) {}
            } else FlowistCollectionWidgetStore.checkIn(c, id, date);
        }
    }
}