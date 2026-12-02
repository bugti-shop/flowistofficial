package nota.npd.com;

import android.app.*;
import android.content.*;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.widget.TextView;
import androidx.core.app.NotificationCompat;
import org.json.*;

/** User-enabled overlay; never covers the lock screen or blocks another app. */
public class FlowistTaskBubbleService extends Service {
    private final Handler handler = new Handler(Looper.getMainLooper());
    private WindowManager windows; private TextView bubble; private WindowManager.LayoutParams layout;
    private JSONObject selected; private int index; private float downX, downY; private int startX, startY;
    private static final int ID = 699999998;
    private final BroadcastReceiver changes = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { render(); } };
    private final Runnable tick = new Runnable() { public void run() { render(); handler.postDelayed(this, 30000); } };
    @Override public void onCreate() {
        super.onCreate(); windows = (WindowManager)getSystemService(WINDOW_SERVICE);
        IntentFilter filter = new IntentFilter(FlowistTaskPressure.CHANGED); filter.addAction(Intent.ACTION_SCREEN_OFF); filter.addAction(Intent.ACTION_USER_PRESENT);
        androidx.core.content.ContextCompat.registerReceiver(this, changes, filter, androidx.core.content.ContextCompat.RECEIVER_NOT_EXPORTED);
    }
    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && "HIDE".equals(intent.getAction())) { FlowistTaskPressure.prefs(this).edit().putBoolean("hidden", true).apply(); stopSelf(); return START_NOT_STICKY; }
        NotificationManager manager = (NotificationManager)getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) { NotificationChannel channel = new NotificationChannel("flowist_task_bubbles", "Floating task reminders", NotificationManager.IMPORTANCE_LOW); channel.setShowBadge(false); manager.createNotificationChannel(channel); }
        PendingIntent hide = PendingIntent.getService(this, ID, new Intent(this, FlowistTaskBubbleService.class).setAction("HIDE"), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification notification = new NotificationCompat.Builder(this, "flowist_task_bubbles").setSmallIcon(R.drawable.flowist_notification_2028)
            .setContentTitle("Flowist task bubble").setContentText("Your selected tasks stay within reach").setOngoing(true)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE).addAction(0, "Hide bubbles", hide).build();
        try {
            if (Build.VERSION.SDK_INT >= 34) startForeground(ID, notification, android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(ID, notification);
        } catch (Exception e) { stopSelf(); return START_NOT_STICKY; }
        handler.removeCallbacks(tick); handler.post(tick); return START_NOT_STICKY;
    }
    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }
    private void removeBubble() { if (bubble != null) { try { windows.removeView(bubble); } catch (Exception ignored) {} bubble = null; } }
    private void render() {
        JSONArray all = FlowistTaskPressure.entries(this), enabled = new JSONArray();
        for (int i = 0; i < all.length(); i++) { JSONObject p = all.optJSONObject(i); if (p != null && p.optBoolean("bubble")) enabled.put(p); }
        if (enabled.length() == 0 || !Settings.canDrawOverlays(this) || FlowistTaskPressure.prefs(this).getBoolean("hidden", false)) { removeBubble(); stopSelf(); return; }
        KeyguardManager keyguard = (KeyguardManager)getSystemService(KEYGUARD_SERVICE);
        if (keyguard.isKeyguardLocked() || !((PowerManager)getSystemService(POWER_SERVICE)).isInteractive()) { removeBubble(); return; }
        selected = enabled.optJSONObject(index % enabled.length()); if (selected == null) return;
        if (bubble == null) {
            bubble = new TextView(this); bubble.setGravity(Gravity.CENTER); bubble.setPadding(dp(8), dp(4), dp(8), dp(4)); bubble.setTextSize(12);
            bubble.setTextColor(getColor(R.color.widget_text_light)); bubble.setMaxLines(2); bubble.setEllipsize(android.text.TextUtils.TruncateAt.END);
            layout = new WindowManager.LayoutParams(dp(116), dp(60), Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE, PixelFormat.TRANSLUCENT);
            layout.gravity = Gravity.TOP | Gravity.START; layout.x = getResources().getDisplayMetrics().widthPixels - dp(120); layout.y = dp(160);
            bubble.setOnTouchListener((view, event) -> {
                if (event.getAction() == MotionEvent.ACTION_DOWN) { downX = event.getRawX(); downY = event.getRawY(); startX = layout.x; startY = layout.y; return true; }
                if (event.getAction() == MotionEvent.ACTION_MOVE) {
                    layout.x = Math.max(0, Math.min(getResources().getDisplayMetrics().widthPixels - dp(116), startX + (int)(event.getRawX() - downX)));
                    layout.y = Math.max(dp(24), Math.min(getResources().getDisplayMetrics().heightPixels - dp(100), startY + (int)(event.getRawY() - downY)));
                    windows.updateViewLayout(bubble, layout); return true;
                }
                if (event.getAction() == MotionEvent.ACTION_UP && Math.abs(event.getRawX() - downX) + Math.abs(event.getRawY() - downY) < dp(8)) {
                    if (selected != null) try { FlowistTaskPressure.open(this, selected).send(); } catch (PendingIntent.CanceledException ignored) {} return true;
                }
                return true;
            });
            try { windows.addView(bubble, layout); } catch (Exception e) { bubble = null; stopSelf(); return; }
        }
        int left = FlowistTaskPressure.remaining(selected);
        GradientDrawable background = new GradientDrawable(); background.setColor(getColor(R.color.widget_card_light)); background.setCornerRadius(dp(30));
        background.setStroke(dp(3), selected.optBoolean("pressure") ? FlowistTaskPressure.tone(this, left) : WidgetBridgePlugin.accentColor(this)); bubble.setBackground(background);
        bubble.setText(selected.optString("text") + (selected.optBoolean("pressure") && selected.optDouble("end", 0) > 0 ? "\n" + left + "% time left" : ""));
        bubble.setContentDescription("Open task: " + selected.optString("text"));
        // Multiple selected tasks rotate gently rather than filling the screen with overlays.
        index = (index + 1) % enabled.length();
    }
    @Override public void onDestroy() { handler.removeCallbacks(tick); removeBubble(); unregisterReceiver(changes); super.onDestroy(); }
    @Override public IBinder onBind(Intent intent) { return null; }
}
