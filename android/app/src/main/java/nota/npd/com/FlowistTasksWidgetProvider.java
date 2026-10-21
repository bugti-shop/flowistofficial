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

        Intent svc = new Intent(context, FlowistTasksWidgetService.class);
        svc.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
        svc.setData(Uri.parse(svc.toUri(Intent.URI_INTENT_SCHEME)));
        views.setRemoteAdapter(R.id.widget_task_list, svc);
        views.setEmptyView(R.id.widget_task_list, R.id.widget_empty);

        // Template for ring taps; the factory fills in the task id per row.
        // Mutable so the fill-in extra (task id) can be merged at tap time.
        Intent complete = new Intent(context, FlowistTasksWidgetProvider.class);
        complete.setAction(ACTION_COMPLETE);
        PendingIntent completePi = PendingIntent.getBroadcast(context, 0, complete,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE);
        views.setPendingIntentTemplate(R.id.widget_task_list, completePi);

        mgr.updateAppWidget(widgetId, views);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent != null && ACTION_COMPLETE.equals(intent.getAction())) {
            String id = intent.getStringExtra(EXTRA_TASK_ID);
            if (id != null) FlowistWidgetTaskStore.markCompleted(context, id);
        }
    }
}
