package nota.npd.com;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;

/**
 * Home-screen Tasks widget. Renders entirely on the launcher:
 * - The scrollable list is served by FlowistTasksWidgetService (a real
 *   ListView) from the local store — hand scrolling, no paging buttons.
 * - The red circled "+" button launches QuickAddOverlayActivity — the
 *   translucent overlay hosting the real in-app TaskInputSheet. No deep
 *   link, MainActivity never starts.
 * - The title + chevron open WidgetFolderPickerActivity, a native popup
 *   over the launcher; choosing a folder filters the list and retitles it.
 * - The Completed header toggles (hidden by default) through the template.
 * - Ring taps and title taps arrive here as ACTION_ITEM broadcasts through
 *   the list's PendingIntent template: rings complete the task natively,
 *   titles launch the same overlay showing Task Detail.
 * - Colors follow the app theme: the app pushes light/dark with every
 *   update and this provider picks the matching drawables and text colors.
 */
public class FlowistTasksWidgetProvider extends AppWidgetProvider {

    public static final String ACTION_COMPLETE = "nota.npd.com.action.WIDGET_TASK_COMPLETE";
    public static final String EXTRA_TASK_ID = "task_id";
    public static final String ACTION_ITEM = "nota.npd.com.action.WIDGET_ITEM";
    public static final String EXTRA_TARGET = "target";
    public static final String TARGET_COMPLETE = "complete";
    public static final String TARGET_DETAIL = "detail";
    public static final String TARGET_TOGGLE_COMPLETED = "toggle_completed";

    @Override
    public void onUpdate(Context context, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) {
            measureRows(context, mgr, id);
            updateWidget(context, mgr, id);
        }
        QuickAddWarmup.warm(context);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager mgr, int widgetId,
                                          android.os.Bundle options) {
        measureRows(context, mgr, widgetId);
        updateWidget(context, mgr, widgetId);
    }

    // Layout constants (dp) — must match widget_tasks.xml.
    private static final int ROOT_PADDING = 4, HEADER = 56, LIST_TOP = 4, DIVIDER = 3, VISIBLE_ROWS = 5;
    static final int MIN_ROW = 36, MAX_ROW = 56;

    /**
     * Size rows from the widget's actual height so exactly five task cards
     * fit with the same 4dp edge on every side — no half-cut fifth row.
     */
    static void measureRows(Context context, AppWidgetManager mgr, int widgetId) {
        try {
            android.os.Bundle o = mgr.getAppWidgetOptions(widgetId);
            boolean portrait = context.getResources().getConfiguration().orientation
                    != android.content.res.Configuration.ORIENTATION_LANDSCAPE;
            int h = o.getInt(portrait ? AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT
                    : AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0);
            if (h <= 0) return;
            int avail = h - ROOT_PADDING * 2 - HEADER - LIST_TOP - DIVIDER * (VISIBLE_ROWS - 1) - 1;
            int row = Math.max(MIN_ROW, Math.min(MAX_ROW, avail / VISIBLE_ROWS));
            FlowistWidgetTaskStore.setRowHeightDp(context, widgetId, row);
        } catch (Exception ignored) {}
    }

    static void updateWidget(Context context, AppWidgetManager mgr, int widgetId) {
        boolean dark = FlowistWidgetTaskStore.isDark(context);
        int textColor = dark ? Color.parseColor("#F5F5F5") : Color.parseColor("#1F2937");
        int mutedColor = dark ? Color.parseColor("#99FFFFFF") : Color.parseColor("#6B7280");

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_tasks);
        views.setImageViewResource(R.id.widget_logo, LauncherIconPlugin.widgetLogoResource(context));
        views.setImageViewBitmap(R.id.widget_add_button, WidgetBridgePlugin.addIcon(context));
        views.setInt(R.id.widget_root, "setBackgroundResource",
                dark ? R.drawable.widget_tasks_bg : R.drawable.widget_tasks_bg_light);
        views.setInt(R.id.widget_header, "setBackgroundResource",
                dark ? R.drawable.widget_header_bg_dark : R.drawable.widget_header_bg_light);
        views.setTextColor(R.id.widget_empty, mutedColor);
        views.setInt(R.id.widget_folder_toggle, "setColorFilter", mutedColor);

        // Header title = selected folder name, or Inbox.
        String selectedFolder = FlowistWidgetTaskStore.resolveSelectedFolder(context);
        String title = context.getString(R.string.widget_inbox_title);
        for (FlowistWidgetTaskStore.WidgetFolder f : FlowistWidgetTaskStore.getFolders(context)) {
            if (f.id.equals(selectedFolder)) title = f.name;
        }
        views.setTextViewText(R.id.widget_title, title);
        views.setTextColor(R.id.widget_title, textColor);

        // "+" opens the Quick-Add overlay activity directly (no deep link).
        Intent add = new Intent(context, QuickAddOverlayActivity.class);
        add.putExtra("widget_type", "tasks");
        add.setAction("nota.npd.com.action.QUICK_ADD");
        add.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP
                | Intent.FLAG_ACTIVITY_NO_ANIMATION);
        PendingIntent addPi = PendingIntent.getActivity(context, 0, add,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        views.setOnClickPendingIntent(R.id.widget_add_button, addPi);

        // Title + chevron open the native folder picker as a floating popup
        // over the launcher (outside the widget). No WebView, no MainActivity.
        Intent pick = new Intent(context, WidgetFolderPickerActivity.class)
                .setData(Uri.parse("flowist-widget:folders/" + widgetId))
                .putExtra("widget_id", widgetId)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION);
        views.setOnClickPendingIntent(R.id.widget_folder_toggle_group, PendingIntent.getActivity(context, widgetId, new Intent(add).setData(Uri.parse("flowist-widget:premium-folders/" + widgetId)),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));

        // Scrollable task list served by the RemoteViewsService.
        Intent adapter = new Intent(context, FlowistTasksWidgetService.class);
        adapter.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
        adapter.setData(Uri.parse(adapter.toUri(Intent.URI_INTENT_SCHEME)));
        views.setRemoteAdapter(R.id.widget_task_list, adapter);
        views.setEmptyView(R.id.widget_task_list, R.id.widget_empty);

        // One broadcast template; each row fills in target (complete/detail)
        // and the task id. Templates with fill-ins must be mutable on 31+.
        Intent template = new Intent(context, FlowistTasksWidgetProvider.class).setAction(ACTION_ITEM);
        views.setPendingIntentTemplate(R.id.widget_task_list, PendingIntent.getBroadcast(context, 0, template,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE));

        mgr.updateAppWidget(widgetId, views);
        mgr.notifyAppWidgetViewDataChanged(new int[]{widgetId}, R.id.widget_task_list);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent == null || intent.getAction() == null) return;
        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        switch (intent.getAction()) {
            case ACTION_ITEM: {
                if (!"single-task".equals(intent.getStringExtra("widget_type"))) {
                    Intent guarded = new Intent(context, QuickAddOverlayActivity.class)
                            .putExtra("widget_type", "tasks").putExtra(EXTRA_TASK_ID, intent.getStringExtra(EXTRA_TASK_ID))
                            .putExtra("goal_quantity", "goal".equals(intent.getStringExtra(EXTRA_TARGET)))
                            .setData(Uri.parse("flowist-widget:guard/" + intent.getIntExtra("widget_id", -1) + "/" + intent.getStringExtra(EXTRA_TARGET)))
                            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_NO_ANIMATION);
                    try { context.startActivity(guarded); } catch (Exception ignored) {}
                    return;
                }
                if (TARGET_TOGGLE_COMPLETED.equals(intent.getStringExtra(EXTRA_TARGET))) {
                    int widgetId = intent.getIntExtra("widget_id", -1);
                    if (widgetId != -1) {
                        FlowistWidgetTaskStore.setCompletedOpen(context, widgetId,
                                !FlowistWidgetTaskStore.isCompletedOpen(context, widgetId));
                        mgr.notifyAppWidgetViewDataChanged(new int[]{widgetId}, R.id.widget_task_list);
                    }
                    return;
                }
                String taskId = intent.getStringExtra(EXTRA_TASK_ID);
                if (taskId == null || taskId.isEmpty()) return;
                boolean goalTap = "goal".equals(intent.getStringExtra(EXTRA_TARGET));
                for (FlowistWidgetTaskStore.WidgetTask task : FlowistWidgetTaskStore.getTasks(context)) {
                    if (task.id.equals(taskId) && task.hasGoal() && TARGET_COMPLETE.equals(intent.getStringExtra(EXTRA_TARGET))) goalTap = true;
                }
                if (TARGET_COMPLETE.equals(intent.getStringExtra(EXTRA_TARGET)) && !goalTap) {
                    FlowistWidgetTaskStore.markCompleted(context, taskId);
                } else if (TARGET_DETAIL.equals(intent.getStringExtra(EXTRA_TARGET)) || goalTap) {
                    // Widget taps grant a short activity-start grace period, so
                    // the overlay can be launched straight from this receiver.
                    Intent detail = new Intent(context, QuickAddOverlayActivity.class)
                            .setAction("nota.npd.com.action.WIDGET_DETAIL")
                            .setData(Uri.parse("flowist-widget:detail/" + Uri.encode(taskId)))
                            .putExtra(EXTRA_TASK_ID, taskId)
                            .putExtra("widget_type", "single-task")
                            .putExtra("goal_quantity", goalTap)
                            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP
                                    | Intent.FLAG_ACTIVITY_NO_ANIMATION);
                    try {
                        context.startActivity(detail);
                    } catch (Exception ignored) {}
                }
                return;
            }
            case ACTION_COMPLETE: {
                String id = intent.getStringExtra(EXTRA_TASK_ID);
                if (id != null) {
                    Intent complete = new Intent(context, FlowistTasksWidgetProvider.class)
                            .setAction(ACTION_ITEM).putExtra(EXTRA_TASK_ID, id)
                            .putExtra(EXTRA_TARGET, TARGET_COMPLETE);
                    onReceive(context, complete);
                }
                return;
            }
            default:
        }
    }
}
