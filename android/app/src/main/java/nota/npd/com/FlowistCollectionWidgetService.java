package nota.npd.com;

import android.content.Context;
import android.content.Intent;
import android.appwidget.AppWidgetManager;
import android.content.res.Configuration;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.List;

public class FlowistCollectionWidgetService extends RemoteViewsService {
    @Override public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new Factory(getApplicationContext(), intent.getIntExtra("widget_id", -1), intent.getBooleanExtra("habits", false));
    }
    static class Factory implements RemoteViewsFactory {
        final Context c; final int widgetId; final boolean habits;
        final List<JSONObject> rows = new ArrayList<>();
        boolean dark; int height;
        Factory(Context c, int id, boolean habits) { this.c = c; widgetId = id; this.habits = habits; }
        @Override public void onCreate() { QuickAddWarmup.warm(c); }
        @Override public void onDestroy() {}
        @Override public void onDataSetChanged() {
            dark = FlowistCollectionWidgetStore.prefs(c).getBoolean("dark", false);
            android.os.Bundle options = AppWidgetManager.getInstance(c).getAppWidgetOptions(widgetId);
            boolean portrait = c.getResources().getConfiguration().orientation != Configuration.ORIENTATION_LANDSCAPE;
            int h = options.getInt(portrait ? AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT : AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 290);
            int count = habits ? 3 : 2; // notes: 2 grid rows x 2 columns = 4 visible
            height = Math.max(habits ? 124 : 96, (h - 8 - 56 - 4 - 4 * (count - 1) - 1) / count);
            rows.clear();
            JSONArray data = FlowistCollectionWidgetStore.array(c, habits ? "habits" : "notes");
            String folder = FlowistCollectionWidgetStore.folder(c, widgetId);
            for (int i = 0; i < data.length(); i++) {
                JSONObject item = data.optJSONObject(i);
                if (item != null && (habits || folder.equals(item.optString("folderId")))) rows.add(item);
            }
        }
        @Override public int getCount() { return rows.size(); }
        @Override public long getItemId(int position) { return position; }
        @Override public boolean hasStableIds() { return false; }
        @Override public int getViewTypeCount() { return 1; }
        @Override public RemoteViews getLoadingView() { return null; }
        @Override public RemoteViews getViewAt(int position) {
            RemoteViews v = new RemoteViews(c.getPackageName(), habits ? R.layout.widget_habit_row : R.layout.widget_note_row);
            if (position < 0 || position >= rows.size()) return v;
            JSONObject item = rows.get(position);
            float density = c.getResources().getDisplayMetrics().density;
            if (habits) {
                int pad = Math.max(0, height - 124) / 2;
                v.setViewPadding(R.id.widget_collection_card, 0, Math.round(pad * density), 0, Math.round(pad * density));
            } else {
                int p = Math.round(10 * density);
                v.setViewPadding(R.id.widget_collection_card, 0, p, 0, p);
            }
            v.setInt(R.id.widget_collection_card, "setBackgroundResource", dark ? R.drawable.widget_task_card : R.drawable.widget_task_card_light);
            v.setTextViewText(R.id.widget_collection_title, item.optString("title"));
            v.setTextColor(R.id.widget_collection_title, c.getColor(dark ? R.color.widget_text : R.color.widget_text_light));
            Intent detail = new Intent().putExtra("item_id", item.optString("id")).putExtra("target", "detail");
            v.setOnClickFillInIntent(R.id.widget_collection_title, detail);
            if (!habits) {
                v.setTextViewText(R.id.widget_collection_preview, item.optString("preview"));
                v.setTextColor(R.id.widget_collection_preview, c.getColor(dark ? R.color.widget_muted : R.color.widget_muted_light));
                v.setOnClickFillInIntent(R.id.widget_collection_preview, detail);
            } else {
                JSONObject today = FlowistSingleWidgetProvider.today(item);
                double target = item.optDouble("goalAmount", 1);
                double current = item.optDouble("goalCurrent", today == null ? 0 : today.optDouble("amount", today.optBoolean("done") ? target : 0));
                v.setImageViewBitmap(R.id.widget_habit_goal, WidgetGoalArtwork.dial(c, 48, current, target, item.optString("goalUnit"), WidgetBridgePlugin.accentColor(c)));
                v.setTextViewText(R.id.widget_habit_emoji, item.optString("emoji"));
                v.setOnClickFillInIntent(R.id.widget_habit_emoji, detail);
                v.setOnClickFillInIntent(R.id.widget_habit_goal, today == null || today.optBoolean("disabled") ? detail : new Intent()
                        .putExtra("item_id", item.optString("id")).putExtra("target", "check").putExtra("date", today.optString("date")));
                int[] ids = {R.id.widget_day_0, R.id.widget_day_1, R.id.widget_day_2, R.id.widget_day_3, R.id.widget_day_4, R.id.widget_day_5, R.id.widget_day_6};
                JSONArray days = item.optJSONArray("days");
                for (int i = 0; i < ids.length; i++) {
                    JSONObject day = days == null ? null : days.optJSONObject(i);
                    if (day == null) continue;
                    int color = day.optBoolean("disabled") ? c.getColor(dark ? R.color.widget_muted : R.color.widget_muted_light) : WidgetBridgePlugin.accentColor(c);
                    double amount = day.optDouble("amount", 0);
                    v.setImageViewBitmap(ids[i], !day.optBoolean("done") && amount > 0
                            ? WidgetGoalArtwork.dial(c, 24, amount, target, "", color)
                            : new FlowistTasksWidgetService.Factory(c, widgetId).ringBitmap(String.format("#%06X", 0xFFFFFF & color), day.optBoolean("done")));
                    v.setContentDescription(ids[i], item.optString("title") + ", " + day.optString("date") + ", " + (day.optBoolean("done") ? "Done" : WidgetGoalArtwork.number(amount) + "/" + WidgetGoalArtwork.number(target)));
                    v.setOnClickFillInIntent(ids[i], new Intent().putExtra("item_id", item.optString("id"))
                            .putExtra("target", "check").putExtra("date", day.optString("date")));
                }
            }
            return v;
        }
    }
}
