package nota.npd.com;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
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
            v.setOnClickPendingIntent(R.id.single_artwork, activity(c, widgetId, launch(c, widgetId, target, null).putExtra("widget_type", "add_notes".equals(kind) ? "add-note" : "add_habits".equals(kind) ? "add-habit" : "add-task")));
            mgr.updateAppWidget(widgetId, v); return;
        }
        boolean dark = FlowistCollectionWidgetStore.prefs(c).getBoolean("dark", FlowistWidgetTaskStore.isDark(c));
        String selected = selection(c, widgetId);
        Intent choose = new Intent(c, WidgetItemPickerActivity.class).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId)
                .setData(Uri.parse("flowist-widget:select/" + widgetId)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        FlowistTasksWidgetService.Factory painter = new FlowistTasksWidgetService.Factory(c, widgetId);
        if ("tasks".equals(kind)) {
            FlowistWidgetTaskStore.WidgetTask task = null;
            for (FlowistWidgetTaskStore.WidgetTask t : FlowistWidgetTaskStore.getTasks(c)) if (selected.equals(t.id)) task = t;
            v.setInt(R.id.widget_task_card_root, "setBackgroundResource", dark ? R.drawable.widget_task_card : R.drawable.widget_task_card_light);
            v.setTextColor(R.id.widget_task_text, c.getColor(dark ? R.color.widget_text : R.color.widget_text_light));
            v.setTextViewText(R.id.widget_task_text, task == null ? c.getString(R.string.widget_choose_task) : task.text);
            v.setViewVisibility(R.id.widget_task_ring, task == null ? View.GONE : View.VISIBLE);
            v.setViewVisibility(R.id.widget_task_goal, task != null && task.hasGoal() ? View.VISIBLE : View.GONE);
            PendingIntent detail = activity(c, widgetId, task == null ? choose : launch(c, widgetId, kind, task.id));
            v.setOnClickPendingIntent(R.id.widget_task_card_root, detail);
            v.setOnClickPendingIntent(R.id.widget_task_text, detail);
            if (task != null) {
                v.setImageViewBitmap(R.id.widget_task_ring, painter.ringBitmap(task.color, task.done));
                v.setOnClickPendingIntent(R.id.widget_task_ring, task.done ? detail : taskAction(c, widgetId, task.id, "complete"));
                if (task.hasGoal()) {
                    v.setImageViewBitmap(R.id.widget_task_goal, painter.goalBitmap(task));
                    v.setOnClickPendingIntent(R.id.widget_task_goal, taskAction(c, widgetId, task.id, "goal"));
                }
            }
        } else {
            JSONObject item = item(c, kind, selected);
            PendingIntent detail = activity(c, widgetId, item == null ? choose : launch(c, widgetId, kind, selected));
            if ("habits".equals(kind) && item != null) {
                // Reuse the actual collection card renderer, not another individual design.
                FlowistCollectionWidgetService.Factory card = new FlowistCollectionWidgetService.Factory(c, widgetId, true);
                card.dark = dark; card.height = 124; card.rows.add(item);
                v = card.getViewAt(0);
                v.setOnClickPendingIntent(R.id.widget_habit_emoji, detail);
                JSONObject day = today(item);
                v.setOnClickPendingIntent(R.id.widget_habit_goal, habitAction(c, widgetId, item, day, -1, detail));
                int[] ids = {R.id.widget_day_0, R.id.widget_day_1, R.id.widget_day_2, R.id.widget_day_3, R.id.widget_day_4, R.id.widget_day_5, R.id.widget_day_6};
                JSONArray days = item.optJSONArray("days");
                for (int i = 0; i < ids.length; i++) v.setOnClickPendingIntent(ids[i], habitAction(c, widgetId, item, days == null ? null : days.optJSONObject(i), i, detail));
            } else {
                v.setInt(R.id.widget_collection_card, "setBackgroundResource", "notes".equals(kind)
                        ? (dark ? R.drawable.widget_note_card_dark : R.drawable.widget_note_card_light)
                        : (dark ? R.drawable.widget_task_card : R.drawable.widget_task_card_light));
                v.setTextViewText(R.id.widget_collection_title, item == null ? c.getString("habits".equals(kind) ? R.string.widget_choose_habit : R.string.widget_choose_note) : item.optString("title"));
                v.setTextColor(R.id.widget_collection_title, c.getColor(dark ? R.color.widget_text : R.color.widget_text_light));
                if ("notes".equals(kind)) {
                    v.setTextViewText(R.id.widget_collection_preview, item == null ? "" : item.optString("preview"));
                    v.setTextColor(R.id.widget_collection_preview, c.getColor(dark ? R.color.widget_muted : R.color.widget_muted_light));
                    v.setOnClickPendingIntent(R.id.widget_collection_preview, detail);
                }
            }
            v.setOnClickPendingIntent(R.id.widget_collection_card, detail);
            v.setOnClickPendingIntent(R.id.widget_collection_title, detail);
        }
        mgr.updateAppWidget(widgetId, v);
    }
    static PendingIntent habitAction(Context c, int widgetId, JSONObject item, JSONObject day, int slot, PendingIntent detail) {
        if (day == null || day.optBoolean("disabled")) return detail;
        return activity(c, widgetId, launch(c, widgetId, "habits", item.optString("id"))
                .setData(Uri.parse("flowist-widget:habit-check/" + widgetId + "/" + slot))
                .putExtra("goal_quantity", "amount".equals(item.optString("goalType"))).putExtra("habit_date", day.optString("date")));
    }
    static PendingIntent taskAction(Context c, int widgetId, String id, String target) {
        Intent intent = new Intent(c, FlowistTasksWidgetProvider.class).setAction(FlowistTasksWidgetProvider.ACTION_ITEM)
                .setData(Uri.parse("flowist-widget:single-task/" + widgetId + "/" + target))
                .putExtra("widget_type", "single-task")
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
                .putExtra("widget_type", "tasks".equals(kind) ? "single-task" : "habits".equals(kind) ? "single-habit" : "single-note")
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
            try { c.startActivity(launch(c, -1, "habits", id).putExtra("goal_quantity", habit != null && "amount".equals(habit.optString("goalType"))).putExtra("habit_date", date)); } catch (Exception ignored) {}
        }
    }
}