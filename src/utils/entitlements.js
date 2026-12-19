import { API_BASE } from '../services/ledgerApi.js';

export function hasSmsAutoSync(user) {
  if (!user) return false;
  return Boolean(user.entitlements?.smsAutoSync ?? user.smsAutoSync);
}

export async function refreshUserEntitlements(token, currentUser, setUser) {
  if (!token || !currentUser) return currentUser;

  try {
    const res = await fetch(`${API_BASE}/me/entitlements`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return currentUser;

    const data = await res.json().catch(() => null);
    if (!data) return currentUser;
    const updatedUser = {
      ...currentUser,
      accountTier: data.accountTier || currentUser.accountTier,
      entitlements: {
        smsAutoSync: Boolean(data.entitlements?.smsAutoSync),
        customThemes: Boolean(data.entitlements?.customThemes),
        premiumVault: Boolean(data.entitlements?.premiumVault),
      },
    };

    setUser(updatedUser);
    return updatedUser;
  } catch (err) {
    console.error("Failed to refresh entitlements:", err);
    return currentUser;
  }
}

export async function handleSyncSmsPress({
  token,
  user,
  setUser,
  showToast,
  openSmsSyncModal,
}) {
  let activeUser = user;
  if (!hasSmsAutoSync(activeUser)) {
    activeUser = await refreshUserEntitlements(token, user, setUser);
  }

  if (!hasSmsAutoSync(activeUser)) {
    showToast("SMS Auto Detect is restricted. Ask admin to enable access.");
    return;
  }

  openSmsSyncModal();
}