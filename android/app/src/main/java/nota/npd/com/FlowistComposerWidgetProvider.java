package nota.npd.com;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

/**
 * Launcher-resident task composer. Tapping anywhere opens the same
 * QuickAddOverlayActivity sheet the Tasks widget "+" uses, which raises the
 * system keyboard immediately — no deep link, the app never opens.
 */
public class FlowistComposerWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_composer);
            Intent add = new Intent(context, QuickAddOverlayActivity.class);
            add.setAction("nota.npd.com.action.QUICK_ADD");
            add.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP
                    | Intent.FLAG_ACTIVITY_NO_ANIMATION);
            PendingIntent pi = PendingIntent.getActivity(context, 7100, add,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            views.setOnClickPendingIntent(R.id.widget_composer_root, pi);
            views.setOnClickPendingIntent(R.id.widget_composer_box, pi);
            manager.updateAppWidget(id, views);
        }
    }
}
