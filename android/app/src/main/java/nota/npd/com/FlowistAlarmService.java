package nota.npd.com;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.Context;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.os.VibrationEffect;
import android.os.Vibrator;
import androidx.core.app.NotificationCompat;

public class FlowistAlarmService extends Service {
    private MediaPlayer player;
    private Vibrator vibrator;
    private static final int NOTIFICATION_ID = 9071;
    @Override public IBinder onBind(Intent intent) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (player != null) { player.stop(); player.release(); player = null; }
        if (vibrator != null) vibrator.cancel();
        String key = intent == null ? null : intent.getStringExtra("key");
        if (key == null) { stopSelf(); return START_NOT_STICKY; }
        String title = intent.getStringExtra("title");
        if (title == null) title = "Reminder";
        String priority = intent.getStringExtra("priority");
        if (priority == null) priority = "None";
        NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && manager != null) {
            NotificationChannel channel = new NotificationChannel(FlowistAlarm.CHANNEL, "Ringing alarms", NotificationManager.IMPORTANCE_HIGH);
            channel.setDescription("Full-screen alarms for time-specific reminders");
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            channel.setSound(null, null); // The service owns continuous playback, not the notification.
            manager.createNotificationChannel(channel);
        }
        Intent screen = new Intent(this, FlowistAlarmActivity.class).putExtra("key", key).putExtra("title", title)
            .putExtra("scheduledAt", intent.getLongExtra("scheduledAt", System.currentTimeMillis())).putExtra("priority", priority)
            .putExtra("test", intent.getBooleanExtra("test", false));
        screen.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        android.os.Bundle launchOptions = null;
        if (Build.VERSION.SDK_INT >= 35) {
            android.app.ActivityOptions options = android.app.ActivityOptions.makeBasic();
            // Android 15+ creators must explicitly grant the alarm PendingIntent
            // background-start privileges. This intent only targets our private alarm Activity.
            options.setPendingIntentCreatorBackgroundActivityStartMode(Build.VERSION.SDK_INT >= 36
                ? android.app.ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOW_ALWAYS
                : android.app.ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOWED);
            launchOptions = options.toBundle();
        }
        PendingIntent full = PendingIntent.getActivity(this, key.hashCode(), screen, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE, launchOptions);
        Intent stop = new Intent(this, FlowistAlarmReceiver.class).setAction(FlowistAlarm.ACTION_DISMISS).putExtra("key", key);
        PendingIntent dismiss = PendingIntent.getBroadcast(this, key.hashCode(), stop, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        android.graphics.Bitmap taskImage = FlowistAlarmImage.load(this, key);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, FlowistAlarm.CHANNEL)
            .setSmallIcon(R.drawable.flowist_notification_2028)
            .setLargeIcon(taskImage)
            .setContentTitle(title)
            .setCategory(NotificationCompat.CATEGORY_ALARM).setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC).setOngoing(true).setContentIntent(full)
            .setFullScreenIntent(full, true).addAction(R.drawable.flowist_notification_2028, "Stop", dismiss);
        if (taskImage != null) builder.setStyle(new NotificationCompat.BigPictureStyle().bigPicture(taskImage).bigLargeIcon((android.graphics.Bitmap) null));
        Notification notification = builder.build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIFICATION_ID, notification, android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(NOTIFICATION_ID, notification);
        // Full-screen intents can become heads-up banners while the phone is
        // unlocked. Only launch directly under a documented BAL exemption:
        // our app is visible, or the user explicitly granted overlay access.
        boolean fullScreenAllowed = Build.VERSION.SDK_INT < 34 || (manager != null && manager.canUseFullScreenIntent());
        android.app.ActivityManager.RunningAppProcessInfo process = new android.app.ActivityManager.RunningAppProcessInfo();
        android.app.ActivityManager.getMyMemoryState(process);
        boolean appVisible = process.importance == android.app.ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND;
        boolean overlayAllowed = Build.VERSION.SDK_INT < 23 || android.provider.Settings.canDrawOverlays(this);
        if (appVisible || (fullScreenAllowed && overlayAllowed)) {
            try { startActivity(screen); }
            catch (Exception error) { android.util.Log.w("FlowistAlarm", "Alarm display blocked; ringing notification remains", error); }
        }
        try {
            player = new MediaPlayer();
            player.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build());
            player.setDataSource(this, Uri.parse("android.resource://" + getPackageName() + "/" + R.raw.flowist_alarm));
            player.setLooping(true);
            player.prepare();
            player.start();
        } catch (Exception error) {
            android.util.Log.w("FlowistAlarm", "Alarm audio unavailable", error);
        }
        // Vibration must still run when media playback fails or audio is muted.
        try {
            vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (vibrator != null && vibrator.hasVibrator()) {
                if (Build.VERSION.SDK_INT >= 26) vibrator.vibrate(VibrationEffect.createWaveform(new long[]{0, 550, 350}, 0), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build());
                else vibrator.vibrate(new long[]{0, 550, 350}, 0);
            }
        } catch (Exception error) {
            android.util.Log.w("FlowistAlarm", "Alarm vibration unavailable", error);
        }
        return START_NOT_STICKY;
    }

    @Override public void onDestroy() {
        if (player != null) { player.stop(); player.release(); player = null; }
        if (vibrator != null) vibrator.cancel();
        super.onDestroy();
    }
}
