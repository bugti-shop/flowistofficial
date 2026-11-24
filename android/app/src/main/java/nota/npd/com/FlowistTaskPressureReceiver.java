package nota.npd.com;
import android.content.*;
public class FlowistTaskPressureReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) { FlowistTaskPressure.refresh(context); }
}
