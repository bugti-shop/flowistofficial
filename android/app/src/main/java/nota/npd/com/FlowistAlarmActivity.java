package nota.npd.com;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.view.GestureDetector;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class FlowistAlarmActivity extends Activity {
    private String key;
    private GestureDetector gestures;
    private boolean isTest;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
        else getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        // Show above the secure lock screen without unlocking the phone.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        // True full-screen: hide status & navigation bars
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);

        // Swipe up anywhere to stop the alarm
        gestures = new GestureDetector(this, new GestureDetector.SimpleOnGestureListener() {
            @Override public boolean onFling(MotionEvent e1, MotionEvent e2, float vx, float vy) {
                if (e1 != null && e2 != null && e1.getY() - e2.getY() > dp(60) && Math.abs(vy) > Math.abs(vx)) {
                    stop(false);
                    return true;
                }
                return false;
            }
        });
        displayAlarm(getIntent(), state == null);
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        displayAlarm(intent, true);
    }

    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (!hasFocus) return;
        // Reapply after waking/unlocking; never let the ringing screen become
        // a dialog or a status-bar-only presentation on focus restoration.
        if (Build.VERSION.SDK_INT >= 30) {
            android.view.WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.hide(android.view.WindowInsets.Type.systemBars());
                controller.setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
        }
    }

    private void displayAlarm(Intent intent, boolean startRinging) {
        key = intent.getStringExtra("key");
        if (key == null && intent.getData() != null) key = intent.getData().getLastPathSegment();
        if (key == null) { finish(); return; }
        isTest = intent.getBooleanExtra("test", false);
        String title = intent.getStringExtra("title");
        long scheduledAt = intent.getLongExtra("scheduledAt", 0L);
        org.json.JSONObject stored = FlowistAlarm.get(this, key);
        if (stored != null) {
            if (title == null) title = stored.optString("title", "Reminder");
            if (scheduledAt == 0L) scheduledAt = stored.optLong("when", 0L);
        }
        buildUi(title == null ? "Reminder" : title, scheduledAt == 0L ? System.currentTimeMillis() : scheduledAt);
        // Recreated screens (rotation) must not start or reschedule the alarm twice.
        if (startRinging && FlowistAlarm.ACTION_FIRE.equals(intent.getAction()) && stored != null) {
            FlowistAlarmReceiver.fire(this, key);
        }
    }

    @Override public boolean dispatchTouchEvent(MotionEvent event) {
        // Catch swipes begun on the card as well as the empty background.
        // Button taps still go to their normal handlers.
        if (gestures != null && gestures.onTouchEvent(event)) return true;
        return super.dispatchTouchEvent(event);
    }

    private void buildUi(String title, long scheduledAt) {
        final int bg = Color.rgb(244, 244, 245);
        final int ink = Color.rgb(24, 24, 27);
        final int muted = Color.rgb(140, 140, 148);
        final int red = Color.rgb(219, 37, 45);
        getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(bg));

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setPadding(dp(28), dp(24), dp(28), dp(32));
        root.setBackgroundColor(bg);

        TextView date = text(new SimpleDateFormat("d MMMM yyyy  •  h:mm a", Locale.getDefault()).format(new Date(scheduledAt)), 16, muted, false);
        root.addView(date, new LinearLayout.LayoutParams(-1, -2));
        TextView task = text(title, 18, ink, true);
        task.setMaxLines(3);
        task.setEllipsize(android.text.TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams taskP = new LinearLayout.LayoutParams(-1, -2);
        taskP.topMargin = dp(12);
        root.addView(task, taskP);

        // Always a square with rounded corners, whatever the photo's shape.
        ImageView image = new ImageView(this) {
            @Override protected void onMeasure(int widthSpec, int heightSpec) {
                int side = Math.min(MeasureSpec.getSize(widthSpec), MeasureSpec.getSize(heightSpec));
                int square = MeasureSpec.makeMeasureSpec(side, MeasureSpec.EXACTLY);
                super.onMeasure(square, square);
            }
        };
        image.setScaleType(ImageView.ScaleType.CENTER_CROP);
        image.setContentDescription(title);
        final float corner = dp(28);
        image.setOutlineProvider(new android.view.ViewOutlineProvider() {
            @Override public void getOutline(View view, android.graphics.Outline outline) {
                outline.setRoundRect(0, 0, view.getWidth(), view.getHeight(), corner);
            }
        });
        image.setClipToOutline(true);
        android.graphics.Bitmap bitmap = FlowistAlarmImage.load(this, key);
        if (bitmap != null) image.setImageBitmap(bitmap);
        else image.setVisibility(View.INVISIBLE);
        android.widget.FrameLayout imageFrame = new android.widget.FrameLayout(this);
        imageFrame.addView(image, new android.widget.FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));
        LinearLayout.LayoutParams imageP = new LinearLayout.LayoutParams(-1, 0, 1f);
        imageP.topMargin = dp(20);
        imageP.bottomMargin = dp(20);
        root.addView(imageFrame, imageP);

        Button stopBtn = new Button(this);
        stopBtn.setText("\u25A0  Stop");
        stopBtn.setAllCaps(false);
        stopBtn.setTextColor(Color.WHITE);
        stopBtn.setTextSize(19);
        stopBtn.setStateListAnimator(null);
        GradientDrawable pill = new GradientDrawable();
        pill.setCornerRadius(dp(32));
        pill.setColor(red);
        stopBtn.setBackground(pill);
        stopBtn.setOnClickListener(v -> stop(false));
        LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(-1, dp(60));
        sp.leftMargin = dp(28);
        sp.rightMargin = dp(28);
        root.addView(stopBtn, sp);

        setContentView(root);
    }

    private TextView text(String value, int size, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(value);
        t.setTextSize(size);
        t.setTextColor(color);
        t.setGravity(Gravity.CENTER);
        if (bold) t.setTypeface(null, Typeface.BOLD);
        return t;
    }

    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }

    private void stop(boolean snooze) {
        // Silence immediately, including the test alarm; the receiver handles scheduling.
        stopService(new Intent(this, FlowistAlarmService.class));
        if (isTest) { finish(); return; }
        Intent action = new Intent(this, FlowistAlarmReceiver.class).setAction(snooze ? FlowistAlarm.ACTION_SNOOZE : FlowistAlarm.ACTION_DISMISS).putExtra("key", key);
        sendBroadcast(action);
        finish();
    }

    @Override public void onBackPressed() {
        stop(false);
    }

    @Override protected void onDestroy() {
        super.onDestroy();
    }
}
