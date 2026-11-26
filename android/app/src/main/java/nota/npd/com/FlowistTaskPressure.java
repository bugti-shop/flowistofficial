package nota.npd.com;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.os.Build;
import android.widget.RemoteViews;
import androidx.core.app.NotificationCompat;
import org.json.*;

/** A notification projection only. Never writes app tasks or resurrects removed IDs. */
public final class FlowistTaskPressure {
    static final String PREFS = "flowist_task_pressure";
    static final String CHANNEL = "flowist_pinned_tasks_lockscreen_v3";
    static final String CHANGED = "nota.npd.com.PRESSURE_CHANGED";
    static android.content.SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    static JSONArray entries(Context c) {
        try { return new JSONArray(prefs(c).getString("entries", "[]")); } catch (Exception e) { return new JSONArray(); }
    }
    static void save(Context c, JSONArray entries) {
        prefs(c).edit().putString("entries", entries.toString()).apply();
        refresh(c);
        c.sendBroadcast(new Intent(CHANGED).setPackage(c.getPackageName()));
    }
    static void prune(Context c, JSONArray tasks) {
        java.util.Set<String> open = new java.util.HashSet<>();
        for (int i = 0; i < tasks.length(); i++) { JSONObject t = tasks.optJSONObject(i); if (t != null && !t.optBoolean("done")) open.add(t.optString("id")); }
        JSONArray next = new JSONArray(), old = entries(c);
        for (int i = 0; i < old.length(); i++) { JSONObject p = old.optJSONObject(i); if (p != null && open.contains(p.optString("taskId"))) next.put(p); }
        save(c, next);
    }
    static int remaining(JSONObject p) {
        double start = p.optDouble("start", 0), end = p.optDouble("end", 0);
        if (end <= start) return 100;
        return 100 - (int)Math.max(0, Math.min(100, (System.currentTimeMillis() - start) / (end - start) * 100));
    }
    static int tone(Context c, int remaining) { return c.getColor(remaining <= 25 ? R.color.pressure_danger : remaining <= 50 ? R.color.pressure_warning : R.color.pressure_safe); }
    static Bitmap bar(Context c, int remaining) {
        Bitmap b = Bitmap.createBitmap(600, 14, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(b); Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setColor(c.getColor(R.color.widget_card)); canvas.drawRoundRect(0, 0, 600, 14, 7, 7, paint);
        paint.setColor(tone(c, remaining)); canvas.drawRoundRect(0, 0, 6 * remaining, 14, 7, 7, paint); return b;
    }
    static PendingIntent open(Context c, JSONObject p) {
        Intent intent = new Intent(c, QuickAddOverlayActivity.class).putExtra("task_id", p.optString("taskId"))
            .putExtra("widget_type", "individual-task").putExtra("widget_kind", "tasks")
            .setData(android.net.Uri.parse("flowist-pressure:" + android.net.Uri.encode(p.optString("taskId"))));
        return PendingIntent.getActivity(c, p.optInt("id"), intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    static void refresh(Context c) {
        NotificationManager manager = (NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) {
            try { manager.deleteNotificationChannel("flowist_pinned_tasks_lockscreen_v2"); } catch (Exception ignored) {}
            // HIGH importance: many launchers (XOS, MIUI) hide low/default "silent" notifications from the lock screen.
            NotificationChannel channel = new NotificationChannel(CHANNEL, "Pinned tasks", NotificationManager.IMPORTANCE_HIGH);
            channel.enableVibration(false);
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC); channel.setShowBadge(false); channel.setSound(null, null); manager.createNotificationChannel(channel);
        }
        JSONArray entries = entries(c); java.util.Set<Integer> wanted = new java.util.HashSet<>(); boolean timed = false;
        for (int i = 0; i < entries.length(); i++) {
            JSONObject p = entries.optJSONObject(i); if (p == null || !p.optBoolean("pinned")) continue;
            int id = p.optInt("id"); wanted.add(id);
            NotificationCompat.Builder builder = new NotificationCompat.Builder(c, CHANNEL).setSmallIcon(R.drawable.flowist_notification_2028)
                .setContentTitle(p.optString("text")).setContentText("Pinned task").setOngoing(true).setAutoCancel(false)
                .setOnlyAlertOnce(true).setVisibility(NotificationCompat.VISIBILITY_PUBLIC).setContentIntent(open(c, p))
                .setPriority(NotificationCompat.PRIORITY_MAX).setCategory(NotificationCompat.CATEGORY_REMINDER).setSilent(true)
                .setPublicVersion(new NotificationCompat.Builder(c, CHANNEL).setSmallIcon(R.drawable.flowist_notification_2028)
                    .setContentTitle(p.optString("text")).setContentText("Pinned task").setOngoing(true).build());
            if (p.optBoolean("pressure") && p.optDouble("end", 0) > p.optDouble("start", 0)) {
                int left = remaining(p); timed = true;
                String label = p.optString("basis", "Deadline") + (System.currentTimeMillis() >= p.optDouble("end") ? " · Overdue" : " · " + (100 - left) + "% of time used");
                RemoteViews view = new RemoteViews(c.getPackageName(), R.layout.task_pressure_notification);
                view.setTextViewText(R.id.pressure_title, p.optString("text")); view.setTextViewText(R.id.pressure_label, label);
                view.setImageViewBitmap(R.id.pressure_bar, bar(c, left));
                builder.setContentText(label).setCustomContentView(view).setCustomBigContentView(view)
                    .setStyle(new NotificationCompat.DecoratedCustomViewStyle()).setColor(tone(c, left));
            }
            try { manager.notify(id, builder.build()); } catch (SecurityException ignored) {}
        }
        if (Build.VERSION.SDK_INT >= 23) for (android.service.notification.StatusBarNotification n : manager.getActiveNotifications())
            if (n.getId() >= 700000000 && n.getId() < 799000000 && !wanted.contains(n.getId())) manager.cancel(n.getId());
        AlarmManager alarms = (AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent tick = PendingIntent.getBroadcast(c, 88221, new Intent(c, FlowistTaskPressureReceiver.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        alarms.cancel(tick);
        // Inexact, battery-respecting background updates. OS may defer these while asleep.
        if (timed) alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + 15 * 60000, tick);
    }
}
