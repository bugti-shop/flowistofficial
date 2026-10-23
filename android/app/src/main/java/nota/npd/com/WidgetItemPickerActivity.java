package nota.npd.com;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.Intent;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import org.json.JSONArray;
import org.json.JSONObject;

/** Android runs configuration before placement; cancel never binds an arbitrary item. */
public class WidgetItemPickerActivity extends Activity {
    private int widgetId;
    private String kind;
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        setResult(RESULT_CANCELED);
        widgetId = getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        AppWidgetManager mgr = AppWidgetManager.getInstance(this);
        android.appwidget.AppWidgetProviderInfo info = mgr.getAppWidgetInfo(widgetId);
        if (info == null) { finish(); return; }
        String name = info.provider.getClassName();
        if (!info.provider.getPackageName().equals(getPackageName()) ||
                !(name.equals(FlowistSingleTaskWidgetProvider.class.getName()) ||
                  name.equals(FlowistSingleHabitWidgetProvider.class.getName()) ||
                  name.equals(FlowistSingleNoteWidgetProvider.class.getName()))) { finish(); return; }
        kind = name.endsWith("SingleHabitWidgetProvider") ? "habits" : name.endsWith("SingleNoteWidgetProvider") ? "notes" : "tasks";
        boolean dark = FlowistCollectionWidgetStore.prefs(this).getBoolean("dark", FlowistWidgetTaskStore.isDark(this));
        int text = getColor(dark ? R.color.widget_text : R.color.widget_text_light);
        LinearLayout layout = new LinearLayout(this); layout.setOrientation(LinearLayout.VERTICAL);
        layout.setPadding(dp(20), dp(24), dp(20), dp(20));
        layout.setBackgroundColor(getColor(dark ? R.color.widget_background : R.color.launch_background));
        TextView title = new TextView(this);
        title.setText("habits".equals(kind) ? R.string.widget_choose_habit : "notes".equals(kind) ? R.string.widget_choose_note : R.string.widget_choose_task);
        title.setTextColor(text); title.setTextSize(22); title.setTypeface(null, android.graphics.Typeface.BOLD);
        title.setPadding(0, 0, 0, dp(16)); layout.addView(title);
        ScrollView scroll = new ScrollView(this);
        LinearLayout list = new LinearLayout(this); list.setOrientation(LinearLayout.VERTICAL); scroll.addView(list);
        if ("tasks".equals(kind)) {
            for (FlowistWidgetTaskStore.WidgetTask task : FlowistWidgetTaskStore.getTasks(this))
                if (!task.done) addRow(list, task.text, task.id, text);
        } else {
            JSONArray items = FlowistCollectionWidgetStore.array(this, kind);
            for (int i = 0; i < items.length(); i++) {
                JSONObject item = items.optJSONObject(i);
                if (item != null) addRow(list, item.optString("title"), item.optString("id"), text);
            }
        }
        if (list.getChildCount() == 0) {
            TextView empty = new TextView(this); empty.setText(R.string.widget_no_selectable_items); empty.setTextColor(text);
            list.addView(empty);
        }
        layout.addView(scroll, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        TextView cancel = new TextView(this); cancel.setText(android.R.string.cancel); cancel.setTextColor(text);
        cancel.setTextSize(16); cancel.setGravity(Gravity.CENTER); cancel.setPadding(0, dp(16), 0, dp(16));
        cancel.setOnClickListener(v -> finish()); layout.addView(cancel);
        setContentView(layout);
    }
    private void addRow(LinearLayout list, String name, String id, int text) {
        if (id.isEmpty()) return;
        TextView row = new TextView(this); row.setText(name); row.setTextColor(text); row.setTextSize(17);
        row.setPadding(0, dp(16), 0, dp(16)); row.setMaxLines(3);
        row.setOnClickListener(v -> {
            if (!getSharedPreferences(FlowistSingleWidgetProvider.PREFS, MODE_PRIVATE).edit().putString("item_" + widgetId, id).commit()) return;
            FlowistSingleWidgetProvider.update(this, AppWidgetManager.getInstance(this), widgetId, kind);
            setResult(RESULT_OK, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId)); finish();
        }); list.addView(row);
    }
    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }
}