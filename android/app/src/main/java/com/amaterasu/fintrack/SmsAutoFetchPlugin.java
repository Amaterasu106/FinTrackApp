package com.amaterasu.fintrack;

import android.content.Context;
import android.content.Intent;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.lang.ref.WeakReference;
import java.util.HashSet;
import java.util.Set;

@CapacitorPlugin(name = "SmsAutoFetch")
public class SmsAutoFetchPlugin extends Plugin {
    private static volatile WeakReference<SmsAutoFetchPlugin> activeInstance = new WeakReference<>(null);

    @Override
    public void load() {
        activeInstance = new WeakReference<>(this);
    }

    @Override
    protected void handleOnDestroy() {
        SmsAutoFetchPlugin current = activeInstance.get();
        if (current == this) {
            activeInstance = new WeakReference<>(null);
        }
        super.handleOnDestroy();
    }

    static void emitIncomingAlert(JSObject alert) {
        SmsAutoFetchPlugin instance = activeInstance.get();
        if (instance != null && alert != null) {
            instance.notifyListeners("bankAlertReceived", alert);
        }
    }

    @PluginMethod
    public void isNotificationAccessEnabled(PluginCall call) {
        Context context = getContext();
        boolean enabled = false;
        if (context != null) {
            Set<String> enabledPackages = NotificationManagerCompat.getEnabledListenerPackages(context);
            enabled = enabledPackages.contains(context.getPackageName());
        }
        JSObject ret = new JSObject();
        ret.put("enabled", enabled);
        call.resolve(ret);
    }

    @PluginMethod
    public void openNotificationAccessSettings(PluginCall call) {
        Context context = getContext();
        if (context == null) {
            call.reject("Context unavailable");
            return;
        }
        try {
            Intent intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("opened", true);
            call.resolve(ret);
        } catch (Exception ex) {
            call.reject("Unable to open notification access settings: " + ex.getMessage());
        }
    }

    @PluginMethod
    public void getPendingAlerts(PluginCall call) {
        JSArray alerts = NotificationStore.getAll(getContext());
        JSObject ret = new JSObject();
        ret.put("alerts", alerts);
        call.resolve(ret);
    }

    @PluginMethod
    public void clearPendingAlerts(PluginCall call) {
        JSArray idsArray = call.getArray("ids");
        Set<String> ids = new HashSet<>();
        if (idsArray != null) {
            for (int i = 0; i < idsArray.length(); i++) {
                String id = idsArray.optString(i, "");
                if (!id.isEmpty()) {
                    ids.add(id);
                }
            }
        }
        NotificationStore.removeByIds(getContext(), ids);
        JSObject ret = new JSObject();
        ret.put("cleared", true);
        call.resolve(ret);
    }
}
