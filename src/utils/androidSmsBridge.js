import { Capacitor, registerPlugin } from '@capacitor/core';

const SmsAutoFetch = registerPlugin('SmsAutoFetch');

export function isAndroidNative() {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export async function checkNotificationAccess() {
  if (!isAndroidNative()) return false;
  try {
    const res = await SmsAutoFetch.isNotificationAccessEnabled();
    return Boolean(res?.enabled);
  } catch {
    return false;
  }
}

export async function openNotificationAccessSettings() {
  if (!isAndroidNative()) return false;
  try {
    await SmsAutoFetch.openNotificationAccessSettings();
    return true;
  } catch {
    return false;
  }
}

export async function getPendingBankAlerts() {
  if (!isAndroidNative()) return [];
  try {
    const res = await SmsAutoFetch.getPendingAlerts();
    return Array.isArray(res?.alerts) ? res.alerts : [];
  } catch {
    return [];
  }
}

export async function clearPendingBankAlerts(ids = []) {
  if (!isAndroidNative()) return;
  try {
    await SmsAutoFetch.clearPendingAlerts({ ids });
  } catch {
    // Ignore native cleanup failures
  }
}

export function subscribeToBankAlerts(onAlert) {
  if (!isAndroidNative() || typeof onAlert !== 'function') {
    return () => {};
  }

  let listenerHandle = null;
  let cancelled = false;

  SmsAutoFetch.addListener('bankAlertReceived', (alert) => {
    if (!cancelled && alert) {
      onAlert(alert);
    }
  })
    .then((handle) => {
      if (cancelled) {
        handle.remove();
      } else {
        listenerHandle = handle;
      }
    })
    .catch(() => {});

  return () => {
    cancelled = true;
    if (listenerHandle) {
      listenerHandle.remove().catch(() => {});
      listenerHandle = null;
    }
  };
}
