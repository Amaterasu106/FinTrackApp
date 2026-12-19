package com.amaterasu.fintrack;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

final class NotificationStore {
    private static final String PREFS_NAME = "fintrack_notif_queue";
    private static final String KEY_ALERTS = "pending_alerts";
    private static final int MAX_ALERTS = 80;
    private static final long DEDUPE_WINDOW_MS = 15 * 60 * 1000L;
    private static final Object LOCK = new Object();

    private NotificationStore() {}

    static JSObject enqueue(Context context, String packageName, String title, String body, long timestamp) {
        if (context == null || body == null || body.trim().isEmpty()) {
            return null;
        }
        String cleanBody = body.trim();
        String cleanTitle = title != null ? title.trim() : "";
        String cleanPkg = packageName != null ? packageName : "";

        synchronized (LOCK) {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            JSONArray current = readArray(prefs);

            // Prevent duplicate entries when Android re-posts or updates the same notification
            for (int i = 0; i < current.length(); i++) {
                JSONObject existing = current.optJSONObject(i);
                if (existing == null) continue;
                String prevBody = existing.optString("body", "");
                long prevDate = existing.optLong("date", 0L);
                if (cleanBody.equals(prevBody) && Math.abs(timestamp - prevDate) < DEDUPE_WINDOW_MS) {
                    return null;
                }
            }

            String id = "notif_" + timestamp + "_" + Math.abs((cleanPkg + cleanBody).hashCode());
            JSONObject item = new JSONObject();
            try {
                item.put("id", id);
                item.put("address", cleanTitle.isEmpty() ? cleanPkg : cleanTitle);
                item.put("packageName", cleanPkg);
                item.put("body", cleanBody);
                item.put("date", timestamp);
            } catch (Exception ignored) {
                return null;
            }

            JSONArray next = new JSONArray();
            next.put(item);
            for (int i = 0; i < current.length() && next.length() < MAX_ALERTS; i++) {
                next.put(current.optJSONObject(i));
            }

            prefs.edit().putString(KEY_ALERTS, next.toString()).apply();

            JSObject jsItem = new JSObject();
            jsItem.put("id", id);
            jsItem.put("address", cleanTitle.isEmpty() ? cleanPkg : cleanTitle);
            jsItem.put("packageName", cleanPkg);
            jsItem.put("body", cleanBody);
            jsItem.put("date", timestamp);
            return jsItem;
        }
    }

    static JSArray getAll(Context context) {
        JSArray result = new JSArray();
        if (context == null) return result;
        synchronized (LOCK) {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            JSONArray arr = readArray(prefs);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.optJSONObject(i);
                if (obj == null) continue;
                JSObject js = new JSObject();
                js.put("id", obj.optString("id", ""));
                js.put("address", obj.optString("address", ""));
                js.put("packageName", obj.optString("packageName", ""));
                js.put("body", obj.optString("body", ""));
                js.put("date", obj.optLong("date", System.currentTimeMillis()));
                result.put(js);
            }
        }
        return result;
    }

    static void removeByIds(Context context, Set<String> idsToRemove) {
        if (context == null) return;
        synchronized (LOCK) {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            if (idsToRemove == null || idsToRemove.isEmpty()) {
                prefs.edit().remove(KEY_ALERTS).apply();
                return;
            }
            JSONArray current = readArray(prefs);
            JSONArray remaining = new JSONArray();
            for (int i = 0; i < current.length(); i++) {
                JSONObject obj = current.optJSONObject(i);
                if (obj == null) continue;
                if (!idsToRemove.contains(obj.optString("id", ""))) {
                    remaining.put(obj);
                }
            }
            prefs.edit().putString(KEY_ALERTS, remaining.toString()).apply();
        }
    }

    private static JSONArray readArray(SharedPreferences prefs) {
        String raw = prefs.getString(KEY_ALERTS, "[]");
        try {
            return new JSONArray(raw);
        } catch (Exception ignored) {
            return new JSONArray();
        }
    }
}
