package nota.npd.com;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/** Shared geometry and native launcher interactions for Notes and Habits. */
public abstract class FlowistCollectionWidgetProvider extends AppWidgetProvider {
    abstract boolean habits();
    @Override public void onUpdate(Context c, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) updateWidget(c, mgr, id, habits());
        QuickAddWarmup.warm(c);
    }
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager mgr, int id, Bundle options) {
        updateWidget(c, mgr, id, habits());
    }
    static void updateWidget(Context c, AppWidgetManager mgr, int id, boolean habits) {
        boolean dark = FlowistCollectionWidgetStore.prefs(c).getBoolean("dark", false);
        RemoteViews v = new RemoteViews(c.getPackageName(), habits ? R.layout.widget_tasks : R.layout.widget_notes);
        v.setImageViewResource(R.id.widget_logo, LauncherIconPlugin.widgetLogoResource(c));
        v.setInt(R.id.widget_root, "setBackgroundResource", dark ? R.drawable.widget_tasks_bg : R.drawable.widget_tasks_bg_light);
        v.setInt(R.id.widget_header, "setBackgroundResource", dark ? R.drawable.widget_header_bg_dark : R.drawable.widget_header_bg_light);
        v.setTextColor(R.id.widget_title, c.getColor(dark ? R.color.widget_text : R.color.widget_text_light));
        v.setTextColor(R.id.widget_empty, c.getColor(dark ? R.color.widget_muted : R.color.widget_muted_light));
        v.setInt(R.id.widget_folder_toggle, "setColorFilter", c.getColor(dark ? R.color.widget_muted : R.color.widget_muted_light));
        String title = habits ? c.getString(R.string.widget_habit_tracker) : c.getString(R.string.widget_inbox_title);
        if (!habits) {
            String folder = FlowistCollectionWidgetStore.folder(c, id);
            JSONArray folders = FlowistCollectionWidgetStore.array(c, "folders");
            for (int i = 0; i < folders.length(); i++) {
                JSONObject f = folders.optJSONObject(i);
                if (f != null && f.optString("id").equals(folder)) title = f.optString("name");
            }
            Intent pick = new Intent(c, WidgetFolderPickerActivity.class).putExtra("widget_id", id)
                    .putExtra("widget_kind", "notes").setData(Uri.parse("flowist-widget:notes-folders/" + id))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION);
            v.setOnClickPendingIntent(R.id.widget_folder_toggle_group, PendingIntent.getActivity(c, id, pick,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
        v.setViewVisibility(R.id.widget_folder_toggle, habits ? View.GONE : View.VISIBLE);
        v.setTextViewText(R.id.widget_title, title);
        v.setTextViewText(R.id.widget_empty, c.getString(habits ? R.string.widget_no_habits : R.string.widget_no_notes));
        v.setContentDescription(R.id.widget_add_button, c.getString(habits ? R.string.widget_add_habit : R.string.widget_add_note));
        v.setImageViewBitmap(R.id.widget_add_button, WidgetBridgePlugin.addIcon(c));
        Intent add = overlay(c, id, habits, null);
        v.setOnClickPendingIntent(R.id.widget_add_button, PendingIntent.getActivity(c, id, add,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        Intent adapter = new Intent(c, FlowistCollectionWidgetService.class).putExtra("widget_id", id).putExtra("habits", habits)
                .setData(Uri.parse("flowist-widget:list/" + id));
        v.setRemoteAdapter(R.id.widget_task_list, adapter);
        v.setEmptyView(R.id.widget_task_list, R.id.widget_empty);
        Class<?> type = habits ? FlowistHabitsWidgetProvider.class : FlowistNotesWidgetProvider.class;
        Intent template = new Intent(c, type).setAction("nota.npd.com.action.COLLECTION_ITEM")
                .setData(Uri.parse("flowist-widget:items/" + id)).putExtra("widget_id", id);
        v.setPendingIntentTemplate(R.id.widget_task_list, PendingIntent.getBroadcast(c, id, template,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE));
        mgr.updateAppWidget(id, v);
        mgr.notifyAppWidgetViewDataChanged(new int[]{id}, R.id.widget_task_list);
    }
    static Intent overlay(Context c, int widgetId, boolean habits, String itemId) {
        return new Intent(c, QuickAddOverlayActivity.class).setAction("nota.npd.com.action.COLLECTION_OVERLAY")
                .setData(Uri.parse("flowist-widget:overlay/" + widgetId + "/" + (itemId == null ? "add" : Uri.encode(itemId))))
                .putExtra("widget_kind", habits ? "habits" : "notes").putExtra("item_id", itemId)
                .putExtra("widget_id", widgetId).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_NO_ANIMATION);
    }
    @Override public void onReceive(Context c, Intent intent) {
        super.onReceive(c, intent);
        if (!"nota.npd.com.action.COLLECTION_ITEM".equals(intent.getAction())) return;
        String id = intent.getStringExtra("item_id");
        if (id == null) return;
        if (habits() && "check".equals(intent.getStringExtra("target"))) {
            JSONObject habit = FlowistSingleWidgetProvider.item(c, "habits", id);
            if (habit != null && "amount".equals(habit.optString("goalType"))) {
                try { c.startActivity(overlay(c, intent.getIntExtra("widget_id", -1), true, id)
                        .putExtra("goal_quantity", true).putExtra("habit_date", intent.getStringExtra("date"))); } catch (Exception ignored) {}
            } else FlowistCollectionWidgetStore.checkIn(c, id, intent.getStringExtra("date"));
        } else {
            try { c.startActivity(overlay(c, intent.getIntExtra("widget_id", -1), habits(), id)); } catch (Exception ignored) {}
        }
    }
}
