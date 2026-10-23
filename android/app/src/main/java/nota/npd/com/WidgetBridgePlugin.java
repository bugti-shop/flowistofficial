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
