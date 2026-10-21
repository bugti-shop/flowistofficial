package nota.npd.com;

import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;

import java.util.List;

/**
 * Serves task rows to the widget's ListView straight from the local store,
 * so the list renders and scrolls on the launcher with the app fully closed.
 */
public class FlowistTasksWidgetService extends RemoteViewsService {

    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new Factory(getApplicationContext());
    }

    static class Factory implements RemoteViewsFactory {
        private final Context context;
        private List<FlowistWidgetTaskStore.WidgetTask> tasks;

        Factory(Context context) { this.context = context; }

        @Override public void onCreate() {}

        @Override
        public void onDataSetChanged() {
            tasks = FlowistWidgetTaskStore.getTasks(context);
        }

        @Override public void onDestroy() {}
        @Override public int getCount() { return tasks == null ? 0 : tasks.size(); }
        @Override public int getViewTypeCount() { return 1; }
        @Override public long getItemId(int position) { return position; }
        @Override public boolean hasStableIds() { return false; }
        @Override public RemoteViews getLoadingView() { return null; }

        @Override
        public RemoteViews getViewAt(int position) {
            FlowistWidgetTaskStore.WidgetTask t = tasks.get(position);
            RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.widget_task_row);
            row.setTextViewText(R.id.widget_task_text, t.text);
            row.setImageViewBitmap(R.id.widget_task_ring, ringBitmap(t.color));

            Intent fill = new Intent();
            fill.putExtra(FlowistTasksWidgetProvider.EXTRA_TASK_ID, t.id);
            row.setOnClickFillInIntent(R.id.widget_task_ring, fill);
            return row;
        }

        /**
         * Completion ring exactly matching the in-app circle: 24dp diameter,
         * 2dp stroke, drawn in the task's priority color (any custom hex the
         * app sends is honored by painting a bitmap at runtime).
         */
        private Bitmap ringBitmap(String hex) {
            float d = context.getResources().getDisplayMetrics().density;
            int size = Math.round(24 * d);
            float stroke = 2 * d;
            Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bmp);
            Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(stroke);
            int color;
            try {
                color = Color.parseColor(hex);
            } catch (Exception e) {
                color = Color.parseColor("#94a3b8");
            }
            paint.setColor(color);
            float r = (size - stroke) / 2f;
            canvas.drawCircle(size / 2f, size / 2f, r, paint);
            return bmp;
        }
    }
}
