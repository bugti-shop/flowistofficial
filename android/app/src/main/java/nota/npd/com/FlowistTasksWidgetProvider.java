package nota.npd.com;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.widget.RemoteViews;

/**
 * Home-screen Tasks widget. Renders entirely on the launcher:
 * - The list is served by FlowistTasksWidgetService from the local store.
 * - The "+" button launches QuickAddOverlayActivity — the translucent overlay
 *   hosting the real in-app TaskInputSheet. No deep link, MainActivity never
 *   starts.
 * - Ring taps broadcast ACTION_COMPLETE back here; the task is marked done in
 *   the local store and the app consumes it on next resume.
 */
public class FlowistTasksWidgetProvider extends AppWidgetProvider {

    public static final String ACTION_COMPLETE = "nota.npd.com.action.WIDGET_TASK_COMPLETE";
    public static final String EXTRA_TASK_ID = "task_id";
    private static final String ACTION_PAGE = "nota.npd.com.action.WIDGET_TASK_PAGE";

    @Override
    public void onUpdate(Context context, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) updateWidget(context, mgr, id);
    }

    static void updateWidget(Context context, AppWidgetManager mgr, int widgetId) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_tasks);

        Intent add = new Intent(context, QuickAddOverlayActivity.class);
        add.setAction("nota.npd.com.action.QUICK_ADD");
        add.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent addPi = PendingIntent.getActivity(context, 0, add,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        views.setOnClickPendingIntent(R.id.widget_add_button, addPi);

        // Direct PendingIntents avoid Android 12+ receiver/activity trampolines.
        // The ring is a broadcast; the title launches ONLY the overlay Activity.
        views.removeAllViews(R.id.widget_task_list);
        java.util.List<FlowistWidgetTaskStore.WidgetTask> tasks = FlowistWidgetTaskStore.getTasks(context);
        android.content.SharedPreferences paging = context.getSharedPreferences("flowist_widget_pages", Context.MODE_PRIVATE);
        int pages = Math.max(1, (tasks.size() + 4) / 5);
        int page = Math.min(pages - 1, Math.max(0, paging.getInt("page_" + widgetId, 0)));
        int[] controls = { R.id.widget_previous_button, R.id.widget_next_button };
        for (int i = 0; i < controls.length; i++) {
            Intent change = new Intent(context, FlowistTasksWidgetProvider.class).setAction(ACTION_PAGE)
                    .setData(Uri.parse("flowist-widget:page/" + widgetId + "/" + i))
                    .putExtra("widget_id", widgetId).putExtra("page", i == 0 ? Math.max(0, page - 1) : Math.min(pages - 1, page + 1));
            views.setOnClickPendingIntent(controls[i], PendingIntent.getBroadcast(context, 0, change,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            views.setViewVisibility(controls[i], pages > 1 ? android.view.View.VISIBLE : android.view.View.GONE);
        }
        views.setViewVisibility(R.id.widget_empty, tasks.isEmpty() ? android.view.View.VISIBLE : android.view.View.GONE);
        for (FlowistWidgetTaskStore.WidgetTask task : tasks.subList(page * 5, Math.min(tasks.size(), page * 5 + 5))) {
            RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.widget_task_row);
            row.setTextViewText(R.id.widget_task_text, task.text);
            row.setImageViewBitmap(R.id.widget_task_ring,
                    new FlowistTasksWidgetService.Factory(context).ringBitmap(task.color));
            Intent complete = new Intent(context, FlowistTasksWidgetProvider.class)
                    .setAction(ACTION_COMPLETE).setData(Uri.parse("flowist-widget:complete/" + Uri.encode(task.id)))
                    .putExtra(EXTRA_TASK_ID, task.id);
            row.setOnClickPendingIntent(R.id.widget_task_ring, PendingIntent.getBroadcast(context, 0, complete,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            Intent detail = new Intent(context, QuickAddOverlayActivity.class)
                    .setData(Uri.parse("flowist-widget:detail/" + Uri.encode(task.id)))
                    .putExtra(EXTRA_TASK_ID, task.id)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            row.setOnClickPendingIntent(R.id.widget_task_text, PendingIntent.getActivity(context, 0, detail,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            views.addView(R.id.widget_task_list, row);
        }

        mgr.updateAppWidget(widgetId, views);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent != null && ACTION_PAGE.equals(intent.getAction())) {
            int widgetId = intent.getIntExtra("widget_id", -1);
            if (widgetId != -1) {
                context.getSharedPreferences("flowist_widget_pages", Context.MODE_PRIVATE).edit()
                        .putInt("page_" + widgetId, intent.getIntExtra("page", 0)).apply();
                updateWidget(context, AppWidgetManager.getInstance(context), widgetId);
            }
        }
        if (intent != null && ACTION_COMPLETE.equals(intent.getAction())) {
            String id = intent.getStringExtra(EXTRA_TASK_ID);
            if (id != null) FlowistWidgetTaskStore.markCompleted(context, id);
        }
    }
}
