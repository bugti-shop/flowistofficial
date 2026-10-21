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

    @PluginMethod
    public void updateTasks(PluginCall call) {
        try {
            JSArray tasks = call.getArray("tasks", new JSArray());
            FlowistWidgetTaskStore.setTasks(getContext(), new JSONArray(tasks.toString()));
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
}
