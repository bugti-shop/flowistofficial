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
import java.util.*;

/** One user-enabled, independently draggable overlay per stored task projection. */
public class FlowistTaskBubbleService extends Service {
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Map<String, TaskBubble> bubbles = new LinkedHashMap<>();
    private WindowManager windows;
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
            .setContentTitle("Flowist task bubbles").setContentText("Your selected tasks stay within reach").setOngoing(true)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE).addAction(0, "Hide bubbles", hide).build();
        try {
            if (Build.VERSION.SDK_INT >= 34) startForeground(ID, notification, android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(ID, notification);
        } catch (Exception e) { stopSelf(); return START_NOT_STICKY; }
        handler.removeCallbacks(tick); handler.post(tick); return START_NOT_STICKY;
    }
    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }
    private void remove(String id) {
        TaskBubble bubble = bubbles.remove(id);
        if (bubble != null) try { windows.removeView(bubble.view); } catch (Exception ignored) {}
    }
    private void removeAll() { for (String id : new ArrayList<>(bubbles.keySet())) remove(id); }
    private int priorityColor(JSONObject task) {
        switch (task.optString("priority", "none")) {
            case "high": return getColor(R.color.task_priority_high);
            case "medium": return getColor(R.color.task_priority_medium);
            case "low": return getColor(R.color.task_priority_low);
            default: return getColor(R.color.task_priority_none);
        }
    }
    private void render() {
        JSONArray all = FlowistTaskPressure.entries(this);
        Map<String, JSONObject> enabled = new LinkedHashMap<>();
        for (int i = 0; i < all.length(); i++) {
            JSONObject p = all.optJSONObject(i);
            if (p != null && p.optBoolean("bubble") && !p.optString("taskId").isEmpty()) enabled.put(p.optString("taskId"), p);
        }
        if (enabled.isEmpty() || !Settings.canDrawOverlays(this) || FlowistTaskPressure.prefs(this).getBoolean("hidden", false)) { removeAll(); stopSelf(); return; }
        KeyguardManager keyguard = (KeyguardManager)getSystemService(KEYGUARD_SERVICE);
        if (keyguard.isKeyguardLocked() || !((PowerManager)getSystemService(POWER_SERVICE)).isInteractive()) { removeAll(); return; }
        for (String id : new ArrayList<>(bubbles.keySet())) if (!enabled.containsKey(id)) remove(id);
        for (Map.Entry<String, JSONObject> entry : enabled.entrySet()) {
            TaskBubble bubble = bubbles.get(entry.getKey());
            if (bubble == null) {
                Set<Integer> occupied = new HashSet<>();
                for (TaskBubble current : bubbles.values()) occupied.add(current.slot);
                int slot = 0;
                while (occupied.contains(slot)) slot++;
                bubble = new TaskBubble(entry.getKey(), slot);
                try { windows.addView(bubble.view, bubble.layout); bubbles.put(entry.getKey(), bubble); }
                catch (Exception ignored) { continue; }
            }
            bubble.task = entry.getValue();
            int left = FlowistTaskPressure.remaining(bubble.task);
            GradientDrawable background = new GradientDrawable(); background.setColor(getColor(R.color.widget_card_light)); background.setCornerRadius(dp(30));
            background.setStroke(dp(3), priorityColor(bubble.task)); bubble.view.setBackground(background);
            bubble.view.setText(bubble.task.optString("text") + (bubble.task.optBoolean("pressure") && bubble.task.optDouble("end", 0) > 0 ? "\n" + left + "% time left" : ""));
            bubble.view.setContentDescription("Open task: " + bubble.task.optString("text"));
        }
    }
    private final class TaskBubble {
        final TextView view;
        final WindowManager.LayoutParams layout;
        final int slot;
        JSONObject task;
        float downX, downY;
        int startX, startY;
        TaskBubble(String id, int slot) {
            this.slot = slot;
            view = new TextView(FlowistTaskBubbleService.this); view.setGravity(Gravity.CENTER); view.setPadding(dp(8), dp(4), dp(8), dp(4)); view.setTextSize(12);
            view.setTextColor(getColor(R.color.widget_text_light)); view.setMaxLines(2); view.setEllipsize(android.text.TextUtils.TruncateAt.END);
            layout = new WindowManager.LayoutParams(dp(116), dp(60), Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE, PixelFormat.TRANSLUCENT);
            layout.gravity = Gravity.TOP | Gravity.START;
            int rows = Math.max(1, (getResources().getDisplayMetrics().heightPixels - dp(220)) / dp(68));
            layout.x = Math.max(0, getResources().getDisplayMetrics().widthPixels - dp(120) - (slot / rows) * dp(124));
            layout.y = dp(160) + (slot % rows) * dp(68);
            view.setOnTouchListener((v, event) -> {
                if (event.getAction() == MotionEvent.ACTION_DOWN) { downX = event.getRawX(); downY = event.getRawY(); startX = layout.x; startY = layout.y; return true; }
                if (event.getAction() == MotionEvent.ACTION_MOVE) {
                    layout.x = Math.max(0, Math.min(getResources().getDisplayMetrics().widthPixels - dp(116), startX + (int)(event.getRawX() - downX)));
                    layout.y = Math.max(dp(24), Math.min(getResources().getDisplayMetrics().heightPixels - dp(100), startY + (int)(event.getRawY() - downY)));
                    try { windows.updateViewLayout(view, layout); } catch (Exception ignored) {} return true;
                }
                if (event.getAction() == MotionEvent.ACTION_UP && Math.abs(event.getRawX() - downX) + Math.abs(event.getRawY() - downY) < dp(8)) {
                    if (task != null) try { FlowistTaskPressure.open(FlowistTaskBubbleService.this, task).send(); } catch (PendingIntent.CanceledException ignored) {} return true;
                }
                return true;
            });
        }
    }
    @Override public void onDestroy() { handler.removeCallbacks(tick); removeAll(); unregisterReceiver(changes); super.onDestroy(); }
    @Override public IBinder onBind(Intent intent) { return null; }
}
