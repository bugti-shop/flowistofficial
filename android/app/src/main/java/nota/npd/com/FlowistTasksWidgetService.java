package nota.npd.com;

import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Serves task rows to the widget's scrollable ListView straight from the
 * local store, so the list renders and scrolls on the launcher with the app
 * fully closed. Rows for the selected folder: unsectioned open tasks, then
 * each section header with its open tasks, then a collapsible "Completed"
 * header (hidden by default) followed by that folder's completed tasks.
 */
public class FlowistTasksWidgetService extends RemoteViewsService {

    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        int widgetId = intent.getIntExtra(android.appwidget.AppWidgetManager.EXTRA_APPWIDGET_ID, -1);
        return new Factory(getApplicationContext(), widgetId);
    }

    /** One list row: a task, a section header, or the Completed toggle header. */
    static class Row {
        static final int TASK = 0, SECTION = 1, COMPLETED = 2;
        final int type;
        final FlowistWidgetTaskStore.WidgetTask task;
        final String label;
        final String color;
        Row(int type, FlowistWidgetTaskStore.WidgetTask task, String label, String color) {
            this.type = type; this.task = task; this.label = label; this.color = color;
        }
    }

    static class Factory implements RemoteViewsFactory {
        private final Context context;
        private final int widgetId;
        private final List<Row> rows = new ArrayList<>();
        private boolean dark = true;
        private int rowPadPx = 0;

        Factory(Context context, int widgetId) { this.context = context; this.widgetId = widgetId; }

        @Override public void onCreate() {
            // The launcher binds this service whenever the widget is shown, so
            // the app process is alive: warm the WebView engine now so the
            // first "+" tap doesn't pay Chromium start-up on the launcher.
            QuickAddWarmup.warm(context);
        }

        @Override
        public void onDataSetChanged() {
            dark = FlowistWidgetTaskStore.isDark(context);
            int rowDp = FlowistWidgetTaskStore.getRowHeightDp(context, widgetId);
            float density = context.getResources().getDisplayMetrics().density;
            rowPadPx = Math.round(Math.max(0, rowDp - FlowistTasksWidgetProvider.MIN_ROW) / 2f * density);
            String folder = FlowistWidgetTaskStore.resolveSelectedFolder(context);
            List<FlowistWidgetTaskStore.WidgetTask> unsectioned = new ArrayList<>();
            List<FlowistWidgetTaskStore.WidgetTask> done = new ArrayList<>();
            Map<String, List<FlowistWidgetTaskStore.WidgetTask>> bySection = new HashMap<>();
            List<FlowistWidgetTaskStore.WidgetSection> sections = new ArrayList<>();
            for (FlowistWidgetTaskStore.WidgetSection sec : FlowistWidgetTaskStore.getSections(context)) {
                if (sec.folderId.isEmpty() || sec.folderId.equals(folder)) sections.add(sec);
            }
            for (FlowistWidgetTaskStore.WidgetTask t : FlowistWidgetTaskStore.getTasks(context)) {
                // Inbox ("") shows tasks without a folder; a folder shows only its own.
                if (!folder.equals(t.folderId == null ? "" : t.folderId)) continue;
                if (t.done) { done.add(t); continue; }
                boolean placed = false;
                if (t.sectionId != null && !t.sectionId.isEmpty()) {
                    for (FlowistWidgetTaskStore.WidgetSection sec : sections) {
                        if (sec.id.equals(t.sectionId)) {
                            List<FlowistWidgetTaskStore.WidgetTask> l = bySection.get(sec.id);
                            if (l == null) { l = new ArrayList<>(); bySection.put(sec.id, l); }
                            l.add(t);
                            placed = true;
                            break;
                        }
                    }
                }
                if (!placed) unsectioned.add(t);
            }
            rows.clear();
            // Unsectioned tasks first, without a synthetic header.
            for (FlowistWidgetTaskStore.WidgetTask t : unsectioned) rows.add(new Row(Row.TASK, t, null, null));
            for (FlowistWidgetTaskStore.WidgetSection sec : sections) {
                List<FlowistWidgetTaskStore.WidgetTask> l = bySection.get(sec.id);
                if (l == null || l.isEmpty()) continue;
                rows.add(new Row(Row.SECTION, null, sec.name, sec.color));
                for (FlowistWidgetTaskStore.WidgetTask t : l) rows.add(new Row(Row.TASK, t, null, null));
            }
            if (!done.isEmpty()) {
                boolean open = FlowistWidgetTaskStore.isCompletedOpen(context, widgetId);
                rows.add(new Row(Row.COMPLETED, null,
                        context.getString(R.string.widget_completed) + " (" + done.size() + ")  " + (open ? "\u25BE" : "\u25B8"),
                        null));
                if (open) for (FlowistWidgetTaskStore.WidgetTask t : done) rows.add(new Row(Row.TASK, t, null, null));
            }
        }

        @Override public void onDestroy() {}
        @Override public int getCount() { return rows.size(); }
        @Override public int getViewTypeCount() { return 2; }
        @Override public long getItemId(int position) { return position; }
        @Override public boolean hasStableIds() { return false; }
        @Override public RemoteViews getLoadingView() { return null; }

        @Override
        public RemoteViews getViewAt(int position) {
            if (position < 0 || position >= rows.size()) {
                return new RemoteViews(context.getPackageName(), R.layout.widget_section_row);
            }
            Row r = rows.get(position);
            int muted = dark ? Color.parseColor("#99FFFFFF") : Color.parseColor("#6B7280");
            if (r.type != Row.TASK) {
                RemoteViews header = new RemoteViews(context.getPackageName(), R.layout.widget_section_row);
                header.setTextViewText(R.id.widget_section_text, r.label);
                int color = muted;
                if (r.type == Row.SECTION && r.color != null) {
                    try { color = Color.parseColor(r.color); } catch (Exception ignored) {}
                }
                header.setTextColor(R.id.widget_section_text, color);
                if (r.type == Row.COMPLETED) {
                    Intent toggle = new Intent()
                            .putExtra(FlowistTasksWidgetProvider.EXTRA_TARGET, FlowistTasksWidgetProvider.TARGET_TOGGLE_COMPLETED)
                            .putExtra(FlowistTasksWidgetProvider.EXTRA_TASK_ID, "")
                            .putExtra("widget_id", widgetId);
                    header.setOnClickFillInIntent(R.id.widget_section_text, toggle);
                }
                return header;
            }
            FlowistWidgetTaskStore.WidgetTask t = r.task;
            RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.widget_task_row);
            row.setInt(R.id.widget_task_card_root, "setBackgroundResource",
                    dark ? R.drawable.widget_task_card : R.drawable.widget_task_card_light);
            row.setViewPadding(R.id.widget_task_card_root, 0, rowPadPx, 0, rowPadPx);
            row.setTextViewText(R.id.widget_task_text, t.text);
            int textColor;
            if (t.done) {
                textColor = dark ? Color.parseColor("#99FFFFFF") : Color.parseColor("#9CA3AF");
            } else {
                textColor = dark ? Color.parseColor("#F5F5F5") : Color.parseColor("#1F2937");
            }
            row.setTextColor(R.id.widget_task_text, textColor);
            row.setImageViewBitmap(R.id.widget_task_ring, ringBitmap(t.color, t.done));
            row.setViewVisibility(R.id.widget_task_goal, t.hasGoal() ? android.view.View.VISIBLE : android.view.View.GONE);
            if (t.hasGoal()) row.setImageViewBitmap(R.id.widget_task_goal, goalBitmap(t));

            Intent fill = new Intent();
            fill.putExtra(FlowistTasksWidgetProvider.EXTRA_TASK_ID, t.id);
            Intent complete = new Intent(fill)
                    .putExtra(FlowistTasksWidgetProvider.EXTRA_TARGET, FlowistTasksWidgetProvider.TARGET_COMPLETE);
            row.setOnClickFillInIntent(R.id.widget_task_ring, complete);
            Intent detail = new Intent(fill)
                    .putExtra(FlowistTasksWidgetProvider.EXTRA_TARGET, FlowistTasksWidgetProvider.TARGET_DETAIL);
            row.setOnClickFillInIntent(R.id.widget_task_text, detail);
            row.setOnClickFillInIntent(R.id.widget_task_goal, new Intent(fill)
                    .putExtra(FlowistTasksWidgetProvider.EXTRA_TARGET, "goal"));
            return row;
        }

        /** Largest dial within the existing 36dp content height; never grows the row. */
        Bitmap goalBitmap(FlowistWidgetTaskStore.WidgetTask task) {
            float d = context.getResources().getDisplayMetrics().density;
            int size = Math.round(36 * d);
            Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bmp);
            Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
            int color;
            try { color = Color.parseColor(task.color); }
            catch (Exception ignored) { color = Color.parseColor("#94a3b8"); }
            float stroke = 2.5f * d, inset = stroke / 2;
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(stroke);
            paint.setColor(Color.argb(45, Color.red(color), Color.green(color), Color.blue(color)));
            canvas.drawCircle(size / 2f, size / 2f, (size - stroke) / 2, paint);
            paint.setColor(color);
            canvas.drawArc(inset, inset, size - inset, size - inset, -90,
                    (float) Math.min(1, task.goalCurrent / task.goalTarget) * 360, false, paint);
            String label = java.math.BigDecimal.valueOf(task.goalCurrent).stripTrailingZeros().toPlainString()
                    + "/" + java.math.BigDecimal.valueOf(task.goalTarget).stripTrailingZeros().toPlainString();
            paint.setStyle(Paint.Style.FILL);
            paint.setTypeface(android.graphics.Typeface.create("sans-serif", android.graphics.Typeface.BOLD));
            paint.setTextSize(11 * d);
            float width = paint.measureText(label);
            if (width > 29 * d) paint.setTextSize(paint.getTextSize() * 29 * d / width);
            paint.setTextAlign(Paint.Align.CENTER);
            canvas.drawText(label, size / 2f, size / 2f - (paint.ascent() + paint.descent()) / 2, paint);
            return bmp;
        }

        /**
         * Completion ring exactly matching the in-app circle: 24dp diameter,
         * 2dp stroke, drawn in the task's priority color. Completed tasks get
         * a filled ring with a white check.
         */
        Bitmap ringBitmap(String hex, boolean filled) {
            float d = context.getResources().getDisplayMetrics().density;
            int size = Math.round(24 * d);
            float stroke = 2 * d;
            Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bmp);
            Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
            int color;
            try {
                color = Color.parseColor(hex);
            } catch (Exception e) {
                color = Color.parseColor("#94a3b8");
            }
            paint.setColor(color);
            float r = (size - stroke) / 2f;
            if (filled) {
                paint.setStyle(Paint.Style.FILL);
                canvas.drawCircle(size / 2f, size / 2f, r + stroke / 2f, paint);
                Paint check = new Paint(Paint.ANTI_ALIAS_FLAG);
                check.setStyle(Paint.Style.STROKE);
                check.setStrokeWidth(2 * d);
                check.setStrokeCap(Paint.Cap.ROUND);
                check.setColor(Color.WHITE);
                Path path = new Path();
                path.moveTo(size * 0.30f, size * 0.54f);
                path.lineTo(size * 0.45f, size * 0.69f);
                path.lineTo(size * 0.72f, size * 0.34f);
                canvas.drawPath(path, check);
            } else {
                // Very light priority tint inside the ring, like the app.
                Paint tint = new Paint(Paint.ANTI_ALIAS_FLAG);
                tint.setStyle(Paint.Style.FILL);
                tint.setColor(Color.argb(38, Color.red(color), Color.green(color), Color.blue(color)));
                canvas.drawCircle(size / 2f, size / 2f, r, tint);
                paint.setStyle(Paint.Style.STROKE);
                paint.setStrokeWidth(stroke);
                canvas.drawCircle(size / 2f, size / 2f, r, paint);
            }
            return bmp;
        }
    }
}
