package com.amaterasu.fintrack;

import android.app.Notification;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import com.getcapacitor.JSObject;
import java.util.Locale;
import java.util.regex.Pattern;

public class BankNotificationListenerService extends NotificationListenerService {
    private static final Pattern DIGIT_PATTERN = Pattern.compile(".*\\d.*");
    private static final Pattern FINANCIAL_PATTERN = Pattern.compile(
        ".*\\b(rs\\.?|inr|debited|credited|paid|received|sent|spent|withdrawn|upi|utr|bank|acct|a/c|wallet|refund|cashback)\\b.*",
        Pattern.CASE_INSENSITIVE | Pattern.DOTALL
    );

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null) return;

        String pkg = sbn.getPackageName();
        if (pkg == null || pkg.equals(getPackageName())) return;

        Notification notification = sbn.getNotification();
        if (notification == null) return;

        if ((notification.flags & Notification.FLAG_ONGOING_EVENT) != 0) return;
        if ((notification.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;

        Bundle extras = notification.extras;
        if (extras == null) return;

        String title = extractText(extras.getCharSequence(Notification.EXTRA_TITLE));
        String bigText = extractText(extras.getCharSequence(Notification.EXTRA_BIG_TEXT));
        String text = extractText(extras.getCharSequence(Notification.EXTRA_TEXT));

        String body = !bigText.isEmpty() ? bigText : text;
        if (body.isEmpty()) return;

        String combined = !title.isEmpty() && !body.toLowerCase(Locale.ROOT).contains(title.toLowerCase(Locale.ROOT))
            ? title + " - " + body
            : body;

        if (!looksLikeFinancialAlert(combined)) return;

        long postTime = sbn.getPostTime() > 0 ? sbn.getPostTime() : System.currentTimeMillis();
        JSObject saved = NotificationStore.enqueue(getApplicationContext(), pkg, title, combined, postTime);
        if (saved != null) {
            SmsAutoFetchPlugin.emitIncomingAlert(saved);
        }
    }

    private static String extractText(CharSequence cs) {
        return cs == null ? "" : cs.toString().trim();
    }

    private static boolean looksLikeFinancialAlert(String text) {
        if (text == null || text.isEmpty()) return false;
        if (!DIGIT_PATTERN.matcher(text).matches()) return false;
        return text.contains("₹") || FINANCIAL_PATTERN.matcher(text).matches();
    }
}
