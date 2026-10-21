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
import java.util.List;

/**
 * Serves task rows to the widget's scrollable ListView straight from the
 * local store, so the list renders and scrolls on the launcher with the app
 * fully closed. Rows are: open tasks of the selected folder, then a
 * "Completed" section header followed by that folder's completed tasks.
 */
public class FlowistTasksWidgetService extends RemoteViewsService {

    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new Factory(getApplicationContext());
    }

    static class Factory implements RemoteViewsFactory {
        private static final int TYPE_TASK = 0;
        private static final int TYPE_SECTION = 1;

        private final Context context;
        private final List<FlowistWidgetTaskStore.WidgetTask> rows = new ArrayList<>();
        private final List<Boolean> sectionHeader = new ArrayList<>();
        private boolean dark = true;

        Factory(Context context) { this.context = context; }

        @Override public void onCreate() {}

        @Override
        public void onDataSetChanged() {
            dark = FlowistWidgetTaskStore.isDark(context);
            String folder = FlowistWidgetTaskStore.getSelectedFolder(context);
            List<FlowistWidgetTaskStore.WidgetTask> open = new ArrayList<>();
            List<FlowistWidgetTaskStore.WidgetTask> done = new ArrayList<>();
            for (FlowistWidgetTaskStore.WidgetTask t : FlowistWidgetTaskStore.getTasks(context)) {
                // Inbox ("") shows tasks without a folder; a folder shows only its own.
                if (!folder.equals(t.folderId == null ? "" : t.folderId)) continue;
                (t.done ? done : open).add(t);
            }
            rows.clear();
            sectionHeader.clear();
            for (FlowistWidgetTaskStore.WidgetTask t : open) { rows.add(t); sectionHeader.add(false); }
            if (!done.isEmpty()) {
                rows.add(null);
                sectionHeader.add(true);
                for (FlowistWidgetTaskStore.WidgetTask t : done) { rows.add(t); sectionHeader.add(false); }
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
            if (sectionHeader.get(position)) {
                RemoteViews header = new RemoteViews(context.getPackageName(), R.layout.widget_section_row);
                header.setTextViewText(R.id.widget_section_text, context.getString(R.string.widget_completed));
                header.setTextColor(R.id.widget_section_text,
                        dark ? Color.parseColor("#99FFFFFF") : Color.parseColor("#6B7280"));
                return header;
            }
            FlowistWidgetTaskStore.WidgetTask t = rows.get(position);
            RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.widget_task_row);
            row.setInt(R.id.widget_task_card_root, "setBackgroundResource",
                    dark ? R.drawable.widget_task_card : R.drawable.widget_task_card_light);
            row.setTextViewText(R.id.widget_task_text, t.text);
            int textColor;
            if (t.done) {
                textColor = dark ? Color.parseColor("#99FFFFFF") : Color.parseColor("#9CA3AF");
            } else {
                textColor = dark ? Color.parseColor("#F5F5F5") : Color.parseColor("#1F2937");
            }
            row.setTextColor(R.id.widget_task_text, textColor);
            row.setImageViewBitmap(R.id.widget_task_ring, ringBitmap(t.color, t.done));

            Intent fill = new Intent();
            fill.putExtra(FlowistTasksWidgetProvider.EXTRA_TASK_ID, t.id);
            Intent complete = new Intent(fill)
                    .putExtra(FlowistTasksWidgetProvider.EXTRA_TARGET, FlowistTasksWidgetProvider.TARGET_COMPLETE);
            row.setOnClickFillInIntent(R.id.widget_task_ring, complete);
            Intent detail = new Intent(fill)
                    .putExtra(FlowistTasksWidgetProvider.EXTRA_TARGET, FlowistTasksWidgetProvider.TARGET_DETAIL);
            row.setOnClickFillInIntent(R.id.widget_task_text, detail);
            return row;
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
                paint.setStyle(Paint.Style.STROKE);
                paint.setStrokeWidth(stroke);
                canvas.drawCircle(size / 2f, size / 2f, r, paint);
            }
            return bmp;
        }
    }
}
