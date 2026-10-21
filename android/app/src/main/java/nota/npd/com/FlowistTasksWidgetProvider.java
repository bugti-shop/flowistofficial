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
 * - The chevron beside the title opens a folder panel; choosing a folder
 *   filters the list and retitles the header.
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
    public static final String ACTION_TOGGLE_FOLDERS = "nota.npd.com.action.WIDGET_TOGGLE_FOLDERS";
    public static final String ACTION_SELECT_FOLDER = "nota.npd.com.action.WIDGET_SELECT_FOLDER";
    public static final String EXTRA_TARGET = "target";
    public static final String TARGET_COMPLETE = "complete";
    public static final String TARGET_DETAIL = "detail";

    @Override
    public void onUpdate(Context context, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) updateWidget(context, mgr, id);
    }

    static void updateWidget(Context context, AppWidgetManager mgr, int widgetId) {
        boolean dark = FlowistWidgetTaskStore.isDark(context);
        int textColor = dark ? Color.parseColor("#F5F5F5") : Color.parseColor("#1F2937");
        int mutedColor = dark ? Color.parseColor("#99FFFFFF") : Color.parseColor("#6B7280");

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_tasks);
        views.setInt(R.id.widget_root, "setBackgroundResource",
                dark ? R.drawable.widget_tasks_bg : R.drawable.widget_tasks_bg_light);
        views.setInt(R.id.widget_header, "setBackgroundResource",
                dark ? R.drawable.widget_header_bg_dark : R.drawable.widget_header_bg_light);
        views.setTextColor(R.id.widget_empty, mutedColor);
        views.setInt(R.id.widget_folder_toggle, "setColorFilter", mutedColor);

        // Header title = selected folder name, or Inbox.
        String selectedFolder = FlowistWidgetTaskStore.getSelectedFolder(context);
        String title = context.getString(R.string.widget_inbox_title);
        for (FlowistWidgetTaskStore.WidgetFolder f : FlowistWidgetTaskStore.getFolders(context)) {
            if (f.id.equals(selectedFolder)) title = f.name;
        }
        views.setTextViewText(R.id.widget_title, title);
        views.setTextColor(R.id.widget_title, textColor);

        // "+" opens the Quick-Add overlay activity directly (no deep link).
        Intent add = new Intent(context, QuickAddOverlayActivity.class);
        add.setAction("nota.npd.com.action.QUICK_ADD");
        add.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent addPi = PendingIntent.getActivity(context, 0, add,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        views.setOnClickPendingIntent(R.id.widget_add_button, addPi);

        // Chevron toggles the folder panel (pure broadcast, nothing launches).
        Intent toggle = new Intent(context, FlowistTasksWidgetProvider.class)
                .setAction(ACTION_TOGGLE_FOLDERS)
                .setData(Uri.parse("flowist-widget:folders/" + widgetId))
                .putExtra("widget_id", widgetId);
        views.setOnClickPendingIntent(R.id.widget_folder_toggle, PendingIntent.getBroadcast(context, 0, toggle,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));

        // Folder panel: Inbox + every folder, each a direct broadcast.
        views.removeAllViews(R.id.widget_folder_list);
        boolean panelOpen = FlowistWidgetTaskStore.isFolderPanelOpen(context, widgetId);
        views.setViewVisibility(R.id.widget_folder_list, panelOpen ? View.VISIBLE : View.GONE);
        if (panelOpen) {
            addFolderRow(context, views, widgetId, "", context.getString(R.string.widget_inbox_title),
                    textColor, selectedFolder);
            for (FlowistWidgetTaskStore.WidgetFolder f : FlowistWidgetTaskStore.getFolders(context)) {
                addFolderRow(context, views, widgetId, f.id, f.name, textColor, selectedFolder);
            }
        }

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

    private static void addFolderRow(Context context, RemoteViews views, int widgetId,
                                     String folderId, String name, int textColor, String selectedFolder) {
        RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.widget_folder_row);
        row.setTextViewText(R.id.widget_folder_name, name);
        row.setTextColor(R.id.widget_folder_name,
                folderId.equals(selectedFolder) ? Color.parseColor("#DB252D") : textColor);
        Intent pick = new Intent(context, FlowistTasksWidgetProvider.class)
                .setAction(ACTION_SELECT_FOLDER)
                .setData(Uri.parse("flowist-widget:folder/" + widgetId + "/" + Uri.encode(folderId)))
                .putExtra("widget_id", widgetId)
                .putExtra("folder_id", folderId);
        row.setOnClickPendingIntent(R.id.widget_folder_name, PendingIntent.getBroadcast(context, 0, pick,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        views.addView(R.id.widget_folder_list, row);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent == null || intent.getAction() == null) return;
        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        switch (intent.getAction()) {
            case ACTION_ITEM: {
                String taskId = intent.getStringExtra(EXTRA_TASK_ID);
                if (taskId == null) return;
                if (TARGET_COMPLETE.equals(intent.getStringExtra(EXTRA_TARGET))) {
                    FlowistWidgetTaskStore.markCompleted(context, taskId);
                } else if (TARGET_DETAIL.equals(intent.getStringExtra(EXTRA_TARGET))) {
                    // Widget taps grant a short activity-start grace period, so
                    // the overlay can be launched straight from this receiver.
                    Intent detail = new Intent(context, QuickAddOverlayActivity.class)
                            .setAction("nota.npd.com.action.WIDGET_DETAIL")
                            .setData(Uri.parse("flowist-widget:detail/" + Uri.encode(taskId)))
                            .putExtra(EXTRA_TASK_ID, taskId)
                            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                    try {
                        context.startActivity(detail);
                    } catch (Exception ignored) {}
                }
                return;
            }
            case ACTION_COMPLETE: {
                String id = intent.getStringExtra(EXTRA_TASK_ID);
                if (id != null) FlowistWidgetTaskStore.markCompleted(context, id);
                return;
            }
            case ACTION_TOGGLE_FOLDERS: {
                int widgetId = intent.getIntExtra("widget_id", -1);
                if (widgetId != -1) {
                    FlowistWidgetTaskStore.setFolderPanelOpen(context, widgetId,
                            !FlowistWidgetTaskStore.isFolderPanelOpen(context, widgetId));
                    updateWidget(context, mgr, widgetId);
                }
                return;
            }
            case ACTION_SELECT_FOLDER: {
                int widgetId = intent.getIntExtra("widget_id", -1);
                FlowistWidgetTaskStore.setSelectedFolder(context, intent.getStringExtra("folder_id"));
                if (widgetId != -1) {
                    FlowistWidgetTaskStore.setFolderPanelOpen(context, widgetId, false);
                    updateWidget(context, mgr, widgetId);
                }
                return;
            }
            default:
        }
    }
}
