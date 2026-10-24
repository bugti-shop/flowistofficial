package nota.npd.com;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Minimal Capacitor bridge for the Quick-Add overlay WebView.
 * The web layer calls QuickAddOverlay.close() from the TaskInputSheet's
 * onClose handler; we simply finish() the hosting Activity so the launcher
 * comes back into focus.
 */
@CapacitorPlugin(name = "QuickAddOverlay")
public class QuickAddOverlayPlugin extends Plugin {
    @PluginMethod
    public void getLaunchContext(PluginCall call) {
        String id = getActivity() == null ? null :
                getActivity().getIntent().getStringExtra(FlowistTasksWidgetProvider.EXTRA_TASK_ID);
        // The folder currently shown on the widget: new tasks go there, not Inbox.
        String folderId = FlowistWidgetTaskStore.resolveSelectedFolder(getContext());
        android.content.Intent intent = getActivity() == null ? null : getActivity().getIntent();
        String kind = intent == null ? "tasks" : intent.getStringExtra("widget_kind");
        if ("notes".equals(kind)) folderId = FlowistCollectionWidgetStore.folder(getContext(), intent.getIntExtra("widget_id", -1));
        call.resolve(new JSObject().put("taskId", id).put("folderId", folderId).put("kind", kind == null ? "tasks" : kind)
                .put("widgetType", intent == null ? "tasks" : intent.getStringExtra("widget_type") == null ? ("notes".equals(kind) ? "notes" : "habits".equals(kind) ? "habits" : "tasks") : intent.getStringExtra("widget_type"))
                .put("goalQuantity", intent != null && intent.getBooleanExtra("goal_quantity", false))
                .put("habitDate", intent == null ? null : intent.getStringExtra("habit_date"))
                .put("itemId", intent == null ? null : intent.getStringExtra("item_id")));
    }

    @PluginMethod
    public void showKeyboard(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            android.webkit.WebView view = getBridge().getWebView();
            view.requestFocus();
            android.view.inputmethod.InputMethodManager keyboard =
                    (android.view.inputmethod.InputMethodManager) getContext()
                    .getSystemService(android.content.Context.INPUT_METHOD_SERVICE);
            if (keyboard != null) keyboard.showSoftInput(view,
                    android.view.inputmethod.InputMethodManager.SHOW_IMPLICIT);
            call.resolve();
        });
    }

    @PluginMethod
    public void close(PluginCall call) {
        try {
            // Park the activity instead of finishing it: the WebView stays
            // warm in memory, so the next "+" tap shows the sheet instantly.
            if (getActivity() != null) getActivity().moveTaskToBack(true);
        } catch (Throwable ignored) {}
        call.resolve(new JSObject().put("ok", true));
    }
}
