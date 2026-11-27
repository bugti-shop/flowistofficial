package nota.npd.com;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Restores due repeat counts after the scheduled time, boot or a clock/timezone change. */
public class FlowistBadgeReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        FlowistBadgeManager.onAlarm(context);
    }
}
