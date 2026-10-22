package nota.npd.com;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;

/**
 * Pre-initialises the Chromium WebView engine inside the app process.
 *
 * The first WebView created in a process loads the WebView provider and
 * starts Chromium — hundreds of milliseconds on the main thread. If that
 * happens while the Quick-Add overlay is launching, the launcher's open
 * animation stalls ("the home screen freezes"). Warming runs whenever the
 * process is already alive for widget work (list service bind, widget
 * update, main app start), on this process's own main thread only — never
 * on the launcher. Once warmed, Chromium stays loaded for the process.
 */
public final class QuickAddWarmup {
    private static volatile boolean warmed = false;
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    private QuickAddWarmup() {}

    public static void warm(Context context) {
        if (warmed) return;
        final Context app = context.getApplicationContext();
        MAIN.post(() -> {
            if (warmed) return;
            warmed = true;
            try {
                WebView w = new WebView(app);
                w.getSettings().setJavaScriptEnabled(true);
                w.getSettings().setDomStorageEnabled(true);
                // Destroying keeps the engine loaded; only the view is freed.
                MAIN.postDelayed(() -> {
                    try { w.destroy(); } catch (Throwable ignored) {}
                }, 1500);
            } catch (Throwable t) {
                warmed = false;
            }
        });
    }
}
