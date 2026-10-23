package nota.npd.com;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/**
 * Floating folder list shown OVER the launcher (outside the widget) when the
 * widget's title/chevron is tapped. Pure native views — no WebView and no
 * MainActivity — so it appears instantly. Choosing a folder retitles and
 * refilters the widget, then the popup disappears; tapping outside or Back
 * just closes it.
 */
public class WidgetFolderPickerActivity extends Activity {
    private boolean notes;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        overridePendingTransition(0, 0);
        getWindow().setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));

        final int widgetId = getIntent().getIntExtra("widget_id", -1);
        notes = "notes".equals(getIntent().getStringExtra("widget_kind"));
        boolean dark = notes ? FlowistCollectionWidgetStore.prefs(this).getBoolean("dark", false) : FlowistWidgetTaskStore.isDark(this);
        int surface = dark ? Color.parseColor("#2B2C33") : Color.parseColor("#FBFAF8");
        int text = dark ? Color.parseColor("#F5F5F5") : Color.parseColor("#1F2937");
        int muted = dark ? Color.parseColor("#99FFFFFF") : Color.parseColor("#6B7280");
        int accent = WidgetBridgePlugin.accentColor(this);
        String selected = notes ? FlowistCollectionWidgetStore.folder(this, widgetId) : FlowistWidgetTaskStore.resolveSelectedFolder(this);

        FrameLayout scrim = new FrameLayout(this);
        scrim.setBackgroundColor(Color.parseColor("#66000000"));
        scrim.setOnClickListener(v -> close());

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(surface);
        bg.setCornerRadius(dp(16));
        card.setBackground(bg);
        card.setPadding(0, dp(8), 0, dp(8));
        card.setElevation(dp(12));
        card.setClickable(true); // taps on the card don't close the popup

        TextView heading = new TextView(this);
        heading.setText(R.string.widget_choose_folder);
        heading.setTextColor(muted);
        heading.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        heading.setTypeface(Typeface.DEFAULT_BOLD);
        heading.setPadding(dp(20), dp(8), dp(20), dp(8));
        card.addView(heading);

        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.addView(row(getString(R.string.widget_inbox_title), "", selected, text, accent, widgetId));
        if (notes) {
            org.json.JSONArray folders = FlowistCollectionWidgetStore.array(this, "folders");
            for (int i = 0; i < folders.length(); i++) {
                org.json.JSONObject f = folders.optJSONObject(i);
                if (f != null) list.addView(row(f.optString("name"), f.optString("id"), selected, text, accent, widgetId));
            }
        } else {
            for (FlowistWidgetTaskStore.WidgetFolder f : FlowistWidgetTaskStore.getFolders(this)) {
                list.addView(row(f.name, f.id, selected, text, accent, widgetId));
            }
        }
        ScrollView scroll = new ScrollView(this);
        scroll.addView(list);
        card.addView(scroll, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        int width = Math.min(dp(320), getResources().getDisplayMetrics().widthPixels - dp(48));
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(width, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.gravity = Gravity.CENTER;
        int maxH = (int) (getResources().getDisplayMetrics().heightPixels * 0.6f);
        scroll.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,
                Math.min(maxH, dp(52) * list.getChildCount())));
        scrim.addView(card, lp);
        setContentView(scrim);
    }

    private View row(String name, String folderId, String selected, int text, int accent, int widgetId) {
        TextView tv = new TextView(this);
        tv.setText(name);
        boolean isSelected = folderId.equals(selected);
        tv.setTextColor(isSelected ? accent : text);
        tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        if (isSelected) tv.setTypeface(Typeface.DEFAULT_BOLD);
        tv.setSingleLine(true);
        tv.setEllipsize(android.text.TextUtils.TruncateAt.END);
        tv.setGravity(Gravity.CENTER_VERTICAL);
        tv.setPadding(dp(20), 0, dp(20), 0);
        TypedValue ripple = new TypedValue();
        getTheme().resolveAttribute(android.R.attr.selectableItemBackground, ripple, true);
        tv.setBackgroundResource(ripple.resourceId);
        tv.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(52)));
        tv.setOnClickListener(v -> {
            if (notes) {
                FlowistCollectionWidgetStore.prefs(this).edit().putString("folder_" + widgetId, folderId).apply();
                FlowistCollectionWidgetProvider.updateWidget(this, AppWidgetManager.getInstance(this), widgetId, false);
                close();
                return;
            }
            FlowistWidgetTaskStore.setSelectedFolder(this, folderId);
            AppWidgetManager mgr = AppWidgetManager.getInstance(this);
            if (widgetId != -1) {
                FlowistTasksWidgetProvider.updateWidget(this, mgr, widgetId);
            } else {
                FlowistWidgetTaskStore.notifyWidgets(this);
            }
            close();
        });
        return tv;
    }

    private void close() {
        finish();
        overridePendingTransition(0, 0);
    }

    @Override
    public void onBackPressed() {
        close();
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }
}
