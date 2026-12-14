package com.vedantaicompanyn.veda;

import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.app.Notification;
import android.os.Bundle;
import org.json.JSONArray;
import org.json.JSONObject;

public class WhatsAppNotificationListener extends NotificationListenerService {
    @Override public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null || !"com.whatsapp".equals(sbn.getPackageName())) return;
        Notification n = sbn.getNotification();
        if (n == null || n.extras == null) return;
        Bundle e = n.extras;
        CharSequence title = e.getCharSequence(Notification.EXTRA_TITLE);
        CharSequence text = e.getCharSequence(Notification.EXTRA_BIG_TEXT);
        if (text == null) text = e.getCharSequence(Notification.EXTRA_TEXT);
        String body = text == null ? "" : text.toString().trim();
        String sender = title == null ? "WhatsApp" : title.toString().trim();
        if (body.isEmpty()) return;
        try {
            android.content.SharedPreferences prefs = getSharedPreferences("wa_notifications", MODE_PRIVATE);
            JSONArray old = new JSONArray(prefs.getString("items", "[]"));
            JSONArray next = new JSONArray();
            JSONObject item = new JSONObject();
            item.put("title", sender.substring(0, Math.min(sender.length(), 120)));
            item.put("text", body.substring(0, Math.min(body.length(), 1000)));
            item.put("time", sbn.getPostTime());
            next.put(item);
            for (int i = 0; i < old.length() && next.length() < 10; i++) {
                JSONObject previous = old.optJSONObject(i);
                if (previous != null && !(previous.optString("title").equals(sender) && previous.optString("text").equals(body))) next.put(previous);
            }
            prefs.edit().putString("items", next.toString()).apply();
        } catch (Exception ignored) { }
    }
}