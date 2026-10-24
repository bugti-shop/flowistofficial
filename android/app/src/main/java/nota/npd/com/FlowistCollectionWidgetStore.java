package nota.npd.com;

import android.content.Context;
import android.content.SharedPreferences;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import org.json.JSONArray;
import org.json.JSONObject;

/** Launcher-only snapshot, never an account authority. Pending check-ins survive process death. */
final class FlowistCollectionWidgetStore {
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("flowist_collection_widgets", Context.MODE_PRIVATE); }
    static JSONArray array(Context c, String key) {
        try { return new JSONArray(prefs(c).getString(key, "[]")); } catch (Exception e) { return new JSONArray(); }
    }
    static synchronized void update(Context c, JSONArray notes, JSONArray folders, JSONArray habits, boolean dark) throws Exception {
        // Keep native check-ins visible until their durable app writes have been acknowledged.
        JSONArray pending = array(c, "pending");
        for (int i = 0; i < pending.length(); i++) {
            JSONObject event = pending.getJSONObject(i);
            for (int j = 0; j < habits.length(); j++) {
                JSONObject h = habits.getJSONObject(j);
                if (!h.optString("id").equals(event.optString("id"))) continue;
                JSONArray days = h.optJSONArray("days");
                if (days == null) continue;
                double delta = 0;
                for (int k = 0; k < days.length(); k++) {
                    JSONObject d = days.getJSONObject(k);
                    if (d.optString("date").equals(event.optString("date"))) {
                        delta = event.optDouble("amount") - d.optDouble("amount");
                        d.put("done", event.optBoolean("done"));
                        d.put("amount", event.optDouble("amount"));
                    }
                }
                h.put("goalCurrent", Math.max(0, h.optDouble("goalCurrent") + delta));
            }
        }
        prefs(c).edit().putString("notes", notes.toString()).putString("folders", folders.toString())
                .putString("habits", habits.toString()).putBoolean("dark", dark).apply();
        notifyWidgets(c);
    }
    static String folder(Context c, int id) {
        String selected = prefs(c).getString("folder_" + id, "");
        JSONArray folders = array(c, "folders");
        for (int i = 0; i < folders.length(); i++) {
            JSONObject f = folders.optJSONObject(i);
            if (f != null && f.optString("id").equals(selected)) return selected;
        }
        return "";
    }
    static synchronized void checkIn(Context c, String id, String date) {
        try {
            JSONArray habits = array(c, "habits"), pending = array(c, "pending");
            JSONObject event = null;
            for (int i = 0; i < habits.length(); i++) {
                JSONObject h = habits.getJSONObject(i);
                if (!h.optString("id").equals(id)) continue;
                JSONArray days = h.getJSONArray("days");
                for (int j = 0; j < days.length(); j++) {
                    JSONObject day = days.getJSONObject(j);
                    if (!day.optString("date").equals(date) || day.optBoolean("disabled")) continue;
                    boolean wasDone = day.optBoolean("done");
                    double amount = wasDone ? 0 : day.optDouble("amount") + 1;
                    boolean done = !wasDone && amount >= h.optDouble("goalAmount", 1);
                    h.put("goalCurrent", Math.max(0, h.optDouble("goalCurrent") + amount - day.optDouble("amount")));
                    day.put("done", done).put("amount", amount);
                    event = new JSONObject().put("id", id).put("date", date).put("done", done)
                            .put("amount", amount).put("baseAmount", wasDone ? h.optDouble("goalAmount", 1) : amount - 1)
                            .put("eventId", java.util.UUID.randomUUID().toString());
                }
            }
            if (event == null) return;
            JSONArray next = new JSONArray();
            for (int i = 0; i < pending.length(); i++) {
                JSONObject old = pending.getJSONObject(i);
                if (!old.optString("id").equals(id) || !old.optString("date").equals(date)) next.put(old);
                else if (old.has("baseAmount")) event.put("baseAmount", old.optDouble("baseAmount"));
            }
            next.put(event);
            // commit before repaint: a killed process cannot lose an acknowledged tap.
            if (!prefs(c).edit().putString("habits", habits.toString()).putString("pending", next.toString()).commit()) return;
            notifyWidgets(c);
            c.sendBroadcast(new Intent(WidgetBridgePlugin.ACTION_CHANGED).setPackage(c.getPackageName()));
        } catch (Exception ignored) {}
    }
    static synchronized void acknowledge(Context c, JSONArray ids) throws Exception {
        JSONArray old = array(c, "pending"), next = new JSONArray();
        for (int i = 0; i < old.length(); i++) {
            JSONObject e = old.getJSONObject(i);
            boolean found = false;
            for (int j = 0; j < ids.length(); j++) if (e.optString("eventId").equals(ids.optString(j))) found = true;
            if (!found) next.put(e);
        }
        prefs(c).edit().putString("pending", next.toString()).commit();
    }
    static void notifyWidgets(Context c) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(c);
        for (Class<?> type : new Class<?>[]{FlowistNotesWidgetProvider.class, FlowistHabitsWidgetProvider.class}) {
            for (int id : mgr.getAppWidgetIds(new ComponentName(c, type)))
                FlowistCollectionWidgetProvider.updateWidget(c, mgr, id, type == FlowistHabitsWidgetProvider.class);
        }
        FlowistSingleWidgetProvider.refreshAll(c);
    }
}
