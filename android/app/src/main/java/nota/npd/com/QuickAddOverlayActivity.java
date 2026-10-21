package nota.npd.com;

import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.CapConfig;
import org.json.JSONObject;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;

/**
 * Translucent overlay activity launched by the Quick-Add home-screen widget.
 *
 * Hosts a Capacitor WebView loading the React app at "/quick-add", which
 * renders the SAME <TaskInputSheet/> the in-app "Add Task" flow uses.
 *
 * The theme + explicit transparent Window / WebView background make sure the
 * launcher home screen shows through behind the floating sheet — no white
 * flash while the JS bundle boots.
 */
public class QuickAddOverlayActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Register the tiny native close-bridge BEFORE super.onCreate so the
        // web layer can call QuickAddOverlay.close() the instant it mounts.
        registerPlugin(QuickAddOverlayPlugin.class);
        registerPlugin(WidgetBridgePlugin.class);
        registerPlugin(FlowistAlarmPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    protected void load() {
        // BridgeActivity replaces the activity theme before calling load().
        // Restore the translucent theme and configure the FIRST navigation,
        // rather than loading '/' then redirecting an already painted app.
        setTheme(R.style.AppTheme_QuickAddOverlay);
        getWindow().setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
        getWindow().getDecorView().setBackgroundColor(Color.TRANSPARENT);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
                | WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN);
        WebView webView = findViewById(com.getcapacitor.android.R.id.webview);
        if (webView != null) {
            webView.setBackgroundColor(Color.TRANSPARENT);
            if (webView.getParent() instanceof android.view.View) {
                ((android.view.View) webView.getParent()).setBackgroundColor(Color.TRANSPARENT);
            }
        }
        try {
            // Preserve hostname, scheme and plugin options: both WebViews MUST
            // use the same origin/IndexedDB, including when the phone is offline.
            JSONObject json;
            try (InputStream in = getAssets().open("capacitor.config.json")) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buffer = new byte[4096];
                int count;
                while ((count = in.read(buffer)) != -1) out.write(buffer, 0, count);
                json = new JSONObject(out.toString("UTF-8"));
            }
            JSONObject server = json.optJSONObject("server");
            if (server == null) server = new JSONObject();
            server.remove("url"); // Bundled assets: launcher sheets work offline.
            server.put("appStartPath", "/quick-add");
            json.put("server", server);
            JSONObject android = json.optJSONObject("android");
            if (android == null) android = new JSONObject();
            android.put("backgroundColor", "#00000000");
            json.put("android", android);
            JSONObject plugins = json.optJSONObject("plugins");
            if (plugins == null) plugins = new JSONObject();
            JSONObject splash = new JSONObject();
            splash.put("launchShowDuration", 0);
            splash.put("launchAutoHide", true);
            splash.put("backgroundColor", "#00000000");
            plugins.put("SplashScreen", splash);
            json.put("plugins", plugins);
            config = new CapConfig(getAssets(), json);
        } catch (Exception e) {
            config = new CapConfig.Builder(this).setStartPath("/quick-add")
                    .setBackgroundColor("#00000000").create();
        }
        super.load();
    }

    /**
     * The overlay is parked (moveTaskToBack) rather than finished when the
     * sheet closes, so a later widget tap reaches this warm activity through
     * onNewIntent. Forward the tap to the WebView: the /quick-add page listens
     * for 'quickAddReopen' and resets itself — no cold reload, the sheet and
     * keyboard appear instantly.
     */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String taskId = intent.getStringExtra(FlowistTasksWidgetProvider.EXTRA_TASK_ID);
        String js = "window.dispatchEvent(new CustomEvent('quickAddReopen',{detail:{taskId:"
                + (taskId == null ? "null" : JSONObject.quote(taskId)) + "}}))";
        WebView webView = getBridge() == null ? null : getBridge().getWebView();
        if (webView != null) webView.post(() -> webView.evaluateJavascript(js, null));
    }
}
