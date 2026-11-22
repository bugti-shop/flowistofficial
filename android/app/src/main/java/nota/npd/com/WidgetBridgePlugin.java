package nota.npd.com;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;

import java.util.List;

/**
 * Bridge between the React app and the native Tasks widget.
 *
 * updateTasks: the app pushes the current visible task list whenever tasks
 * change, so the widget always mirrors the app — even while the app is closed.
 * consumeCompletions: the app pulls (and clears) task ids the user completed
 * from the widget, then applies them to real storage.
 */
@CapacitorPlugin(name = "FlowistWidgetBridge")
public class WidgetBridgePlugin extends Plugin {
    static final String ACTION_CHANGED = "nota.npd.com.action.WIDGET_TASKS_CHANGED";
    private android.content.BroadcastReceiver receiver;

    @Override public void load() {
        receiver = new android.content.BroadcastReceiver() {
            @Override public void onReceive(android.content.Context context, android.content.Intent intent) {
                notifyListeners("tasksChanged", new JSObject());
            }
        };
        androidx.core.content.ContextCompat.registerReceiver(getContext(), receiver,
                new android.content.IntentFilter(ACTION_CHANGED), androidx.core.content.ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @Override protected void handleOnDestroy() {
        if (receiver != null) getContext().unregisterReceiver(receiver);
    }

    @PluginMethod public void signalChange(PluginCall call) {
        getContext().sendBroadcast(new android.content.Intent(ACTION_CHANGED).setPackage(getContext().getPackageName()));
        call.resolve();
    }

    @PluginMethod public void requestTaskWidget(PluginCall call) {
        String taskId = call.getString("taskId");
        android.appwidget.AppWidgetManager manager = android.appwidget.AppWidgetManager.getInstance(getContext());
        boolean supported = android.os.Build.VERSION.SDK_INT >= 26 && manager.isRequestPinAppWidgetSupported();
        if (!supported || taskId == null || taskId.isEmpty()) { call.resolve(new JSObject().put("supported", false)); return; }
        android.content.Intent result = new android.content.Intent(getContext(), FlowistSingleTaskWidgetProvider.class)
                .setAction("nota.npd.com.action.PIN_TASK_WIDGET").putExtra("taskId", taskId)
                .setData(android.net.Uri.parse("flowist-pin:" + android.net.Uri.encode(taskId)));
        android.app.PendingIntent callback = android.app.PendingIntent.getBroadcast(getContext(), taskId.hashCode(), result,
                android.app.PendingIntent.FLAG_UPDATE_CURRENT | android.app.PendingIntent.FLAG_MUTABLE);
        boolean requested = manager.requestPinAppWidget(new android.content.ComponentName(getContext(), FlowistSingleTaskWidgetProvider.class), null, callback);
        call.resolve(new JSObject().put("supported", requested));
    }

    @PluginMethod public void setBadge(PluginCall call) {
        int count = Math.max(0, call.getInt("count", 0));
        android.app.NotificationManager manager = (android.app.NotificationManager) getContext().getSystemService(android.content.Context.NOTIFICATION_SERVICE);
        String channelId = "flowist_deadline_badge";
        android.app.NotificationChannel channel = new android.app.NotificationChannel(channelId, "Pending deadlines", android.app.NotificationManager.IMPORTANCE_LOW);
        channel.setShowBadge(true); channel.setSound(null, null); manager.createNotificationChannel(channel);
        if (count == 0) manager.cancel(699999999);
        else manager.notify(699999999, new androidx.core.app.NotificationCompat.Builder(getContext(), channelId)
                .setSmallIcon(R.drawable.flowist_notification_2028).setContentTitle("Flowist")
                .setContentText(count + " unfinished tasks with deadlines").setNumber(count).setOnlyAlertOnce(true).build());
        call.resolve();
    }

    @PluginMethod public void reconcileTaskPins(PluginCall call) {
        try {
            android.app.NotificationManager manager = (android.app.NotificationManager) getContext().getSystemService(android.content.Context.NOTIFICATION_SERVICE);
            String channelId = "flowist_pinned_tasks_lockscreen_v2";
            android.app.NotificationChannel channel = new android.app.NotificationChannel(channelId, "Pinned tasks", android.app.NotificationManager.IMPORTANCE_DEFAULT);
            channel.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC); channel.setShowBadge(false); channel.setSound(null, null);
            manager.createNotificationChannel(channel);
            JSArray pins = call.getArray("pins", new JSArray());
            java.util.Set<Integer> wanted = new java.util.HashSet<>();
            for (int i = 0; i < pins.length(); i++) {
                org.json.JSONObject pin = pins.getJSONObject(i); int id = pin.getInt("id"); wanted.add(id);
                android.content.Intent intent = new android.content.Intent(getContext(), QuickAddOverlayActivity.class)
                        .putExtra("task_id", pin.getString("taskId")).putExtra("widget_type", "individual-task")
                        .putExtra("widget_kind", "tasks").setData(android.net.Uri.parse("flowist-pin-task:" + id));
                android.app.PendingIntent tap = android.app.PendingIntent.getActivity(getContext(), id, intent, android.app.PendingIntent.FLAG_UPDATE_CURRENT | android.app.PendingIntent.FLAG_IMMUTABLE);
                androidx.core.app.NotificationCompat.Builder builder = new androidx.core.app.NotificationCompat.Builder(getContext(), channelId)
                        .setSmallIcon(R.drawable.flowist_notification_2028).setContentTitle(pin.getString("text"))
                        .setContentText("Pinned task").setOngoing(true).setAutoCancel(false).setOnlyAlertOnce(true)
                        .setVisibility(androidx.core.app.NotificationCompat.VISIBILITY_PUBLIC).setContentIntent(tap);
                manager.notify(id, builder.build());
            }
            for (android.service.notification.StatusBarNotification notification : manager.getActiveNotifications()) {
                int id = notification.getId();
                if (id >= 700000000 && id < 799000000 && !wanted.contains(id)) manager.cancel(id);
            }
            call.resolve();
        } catch (Exception e) { call.reject("Could not update pinned tasks", e); }
    }

    @PluginMethod public void updateCollections(PluginCall call) {
        try {
            saveAccent(call);
            FlowistCollectionWidgetStore.update(getContext(), call.getArray("notes", new JSArray()),
                    call.getArray("folders", new JSArray()), call.getArray("habits", new JSArray()), call.getBoolean("dark", false));
            call.resolve();
        } catch (Exception e) { call.reject("updateCollections failed", e); }
    }
    @PluginMethod public void consumeHabitCheckIns(PluginCall call) {
        call.resolve(new JSObject().put("events", FlowistCollectionWidgetStore.array(getContext(), "pending")));
    }
    @PluginMethod public void acknowledgeHabitCheckIns(PluginCall call) {
        try {
            FlowistCollectionWidgetStore.acknowledge(getContext(), call.getArray("ids", new JSArray()));
            call.resolve();
        } catch (Exception e) { call.reject("acknowledgeHabitCheckIns failed", e); }
    }

    @PluginMethod public void acknowledgeCompletions(PluginCall call) {
        FlowistWidgetTaskStore.acknowledgeCompleted(getContext(), call.getArray("ids", new JSArray()));
        call.resolve();
    }

    @PluginMethod
    public void updateTasks(PluginCall call) {
        try {
            saveAccent(call);
            JSArray tasks = call.getArray("tasks", new JSArray());
            JSArray folders = call.getArray("folders", new JSArray());
            JSArray sections = call.getArray("sections", new JSArray());
            boolean dark = call.getBoolean("dark", true);
            FlowistWidgetTaskStore.setTasks(getContext(), new JSONArray(tasks.toString()),
                    new JSONArray(folders.toString()), new JSONArray(sections.toString()), dark);
            call.resolve();
        } catch (Exception e) {
            call.reject("updateTasks failed", e);
        }
    }

    @PluginMethod
    public void consumeCompletions(PluginCall call) {
        List<String> ids = FlowistWidgetTaskStore.consumeCompleted(getContext());
        JSObject ret = new JSObject();
        // Build the array with put(String), which does not throw, instead of
        // the JSArray(Collection) constructor that declares JSONException.
        JSArray idArray = new JSArray();
        for (String id : ids) {
            idArray.put(id);
        }
        ret.put("ids", idArray);
        call.resolve(ret);
    }

    private void saveAccent(PluginCall call) {
        String background = call.getString("background");
        if (background != null && background.matches("#[0-9a-fA-F]{6}"))
            getContext().getSharedPreferences("flowist_widget_appearance", android.content.Context.MODE_PRIVATE)
                    .edit().putString("background", background).apply();
        String accent = call.getString("accent", "#DB252D");
        if (accent == null || !accent.matches("#[0-9a-fA-F]{6}")) return;
        getContext().getSharedPreferences("flowist_widget_appearance", android.content.Context.MODE_PRIVATE)
                .edit().putString("accent", accent).apply();
    }

    static int accentColor(android.content.Context context) {
        String accent = context.getSharedPreferences("flowist_widget_appearance", android.content.Context.MODE_PRIVATE)
                .getString("accent", "#DB252D");
        try { return android.graphics.Color.parseColor(accent); }
        catch (Exception ignored) { return context.getColor(R.color.colorPrimary); }
    }

    static android.graphics.Bitmap addIcon(android.content.Context context) {
        int size = Math.round(48 * context.getResources().getDisplayMetrics().density);
        android.graphics.Bitmap bitmap = android.graphics.Bitmap.createBitmap(size, size, android.graphics.Bitmap.Config.ARGB_8888);
        android.graphics.Canvas canvas = new android.graphics.Canvas(bitmap);
        android.graphics.Paint paint = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
        paint.setColor(accentColor(context));
        canvas.drawCircle(size / 2f, size / 2f, size * 10f / 24f, paint);
        paint.setColor(android.graphics.Color.WHITE);
        paint.setStrokeWidth(size * 2f / 24f);
        canvas.drawLine(size * 7f / 24f, size / 2f, size * 17f / 24f, size / 2f, paint);
        canvas.drawLine(size / 2f, size * 7f / 24f, size / 2f, size * 17f / 24f, paint);
        return bitmap;
    }
}
