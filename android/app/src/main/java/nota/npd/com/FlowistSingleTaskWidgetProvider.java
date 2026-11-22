package nota.npd.com;
public class FlowistSingleTaskWidgetProvider extends FlowistSingleWidgetProvider {
    @Override public void onReceive(android.content.Context context, android.content.Intent intent) {
        if ("nota.npd.com.action.PIN_TASK_WIDGET".equals(intent.getAction())) {
            int id = intent.getIntExtra(android.appwidget.AppWidgetManager.EXTRA_APPWIDGET_ID, android.appwidget.AppWidgetManager.INVALID_APPWIDGET_ID);
            String taskId = intent.getStringExtra("taskId");
            if (id != android.appwidget.AppWidgetManager.INVALID_APPWIDGET_ID && taskId != null) {
                context.getSharedPreferences(PREFS, android.content.Context.MODE_PRIVATE).edit().putString("item_" + id, taskId).apply();
                update(context, android.appwidget.AppWidgetManager.getInstance(context), id, "tasks");
            }
            return;
        }
        super.onReceive(context, intent);
    }
    @Override String kind() { return "tasks"; }
}