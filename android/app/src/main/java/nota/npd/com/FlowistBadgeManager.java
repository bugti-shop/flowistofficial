package nota.npd.com;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.core.app.NotificationCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import me.leolin.shortcutbadger.ShortcutBadger;

/** Numeric launcher badge projection. Task records remain authoritative in app storage. */
public final class FlowistBadgeManager {
    private static final String PREFS = "flowist_launcher_badge";
    private static final String CHANNEL = "flowist_priority_badge_v2";
    private static final int NOTIFICATION_ID = 699999999;
    private static final int ALARM_ID = 88222;

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static void update(Context context, int count, JSONArray updates) {
        prefs(context).edit()
                .putInt("count", Math.max(0, count))
                .putString("updates", updates == null ? "[]" : updates.toString())
                .apply();
        apply(context, count);
        scheduleNext(context);
    }

    static void onAlarm(Context context) {
        long now = System.currentTimeMillis();
        long latest = Long.MIN_VALUE;
        int count = prefs(context).getInt("count", 0);
        try {
            JSONArray updates = new JSONArray(prefs(context).getString("updates", "[]"));
            for (int i = 0; i < updates.length(); i++) {
                JSONObject update = updates.optJSONObject(i);
                if (update == null) continue;
                long at = update.optLong("at", Long.MAX_VALUE);
                if (at <= now && at >= latest) {
                    latest = at;
                    count = Math.max(0, update.optInt("count", count));
                }
            }
        } catch (Exception ignored) { /* Keep the last durable count. */ }
        prefs(context).edit().putInt("count", count).apply();
        apply(context, count);
        scheduleNext(context);
    }

    private static void apply(Context context, int rawCount) {
        int count = Math.max(0, rawCount);
        try {
            if (count == 0) ShortcutBadger.removeCount(context);
            else ShortcutBadger.applyCount(context, count);
        } catch (Exception ignored) { /* The system notification remains the standards-based fallback. */ }
        applyTranssionBadge(context, count);

        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL, "Pending priority tasks", NotificationManager.IMPORTANCE_LOW);
            channel.setShowBadge(true);
            channel.setSound(null, null);
            manager.createNotificationChannel(channel);
        }
        if (count == 0) {
            manager.cancel(NOTIFICATION_ID);
            return;
        }
        try {
            manager.notify(NOTIFICATION_ID, new NotificationCompat.Builder(context, CHANNEL)
                    .setSmallIcon(R.drawable.flowist_notification_2028)
                    .setContentTitle("Flowist")
                    .setContentText(count + " high-priority tasks with reminders left")
                    .setNumber(count)
                    .setBadgeIconType(NotificationCompat.BADGE_ICON_SMALL)
                    .setOnlyAlertOnce(true)
                    .setSilent(true)
                    .setAutoCancel(false)
                    .build());
        } catch (SecurityException ignored) { /* Notification permission is controlled by the user. */ }
    }

    /** Infinix XOS, HiOS and itel launchers use Transsion's unread-count broadcast. */
    private static void applyTranssionBadge(Context context, int count) {
        try {
            Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
            ComponentName component = launch == null ? null : launch.getComponent();
            if (component == null) return;
            Intent intent = new Intent("com.mediatek.action.UNREAD_CHANGED");
            intent.putExtra("com.mediatek.intent.extra.UNREAD_COMPONENT", component);
            intent.putExtra("com.mediatek.intent.extra.UNREAD_NUMBER", count);
            context.sendBroadcast(intent);
        } catch (Exception ignored) { /* Other launchers do not expose Transsion's API. */ }
    }

    private static void scheduleNext(Context context) {
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pending = PendingIntent.getBroadcast(context, ALARM_ID,
                new Intent(context, FlowistBadgeReceiver.class),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        alarms.cancel(pending);

        long now = System.currentTimeMillis();
        long next = Long.MAX_VALUE;
        try {
            JSONArray updates = new JSONArray(prefs(context).getString("updates", "[]"));
            for (int i = 0; i < updates.length(); i++) {
                JSONObject update = updates.optJSONObject(i);
                if (update == null) continue;
                long at = update.optLong("at", Long.MAX_VALUE);
                if (at > now && at < next) next = at;
            }
        } catch (Exception ignored) { return; }
        if (next == Long.MAX_VALUE) return;

        if (Build.VERSION.SDK_INT >= 23) {
            if (Build.VERSION.SDK_INT < 31 || alarms.canScheduleExactAlarms())
                alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pending);
            else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pending);
        } else alarms.set(AlarmManager.RTC_WAKEUP, next, pending);
    }
}
