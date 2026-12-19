const RAW_API_URL =
  import.meta.env?.VITE_API_URL ||
  import.meta.env?.VITE_API_BASE ||
  'https://fintrack-b048.onrender.com';
const CLEAN_BASE = String(RAW_API_URL).replace(/\/+$/, '');
export const API_BASE = CLEAN_BASE.endsWith('/api') ? CLEAN_BASE : `${CLEAN_BASE}/api`;

const TOKEN_STORAGE_KEY = 'fintrack_session_token';

function readStoredToken() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(TOKEN_STORAGE_KEY) : null;
  } catch {
    return null;
  }
}

let authToken = readStoredToken();

export function setSessionToken(token) {
  authToken = token || null;
  try {
    if (typeof localStorage !== 'undefined') {
      if (authToken) {
        localStorage.setItem(TOKEN_STORAGE_KEY, authToken);
      } else {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function getSessionToken() {
  return authToken;
}

const DEFAULT_TIMEOUT_MS = 25000;

async function requestDb(path, options = {}, requiresAuth = true) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (requiresAuth) {
    if (!authToken) {
      const err = new Error('Authentication required');
      err.status = 401;
      throw err;
    }
    headers.Authorization = `Bearer ${authToken}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs || DEFAULT_TIMEOUT_MS);

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      signal: options.signal || controller.signal
    });
  } catch (networkErr) {
    if (networkErr?.name === 'AbortError') {
      const err = new Error('Request timed out. The server may be starting up—please try again.');
      err.status = 408;
      throw err;
    }
    const err = new Error(
      typeof navigator !== 'undefined' && navigator.onLine === false
        ? 'You appear to be offline. Please check your internet connection.'
        : 'Network error. Unable to reach FinTrack server.'
    );
    err.status = 0;
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }

  if (res.status === 204) {
    return {};
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const fallbackMsg =
      res.status >= 500
        ? `Server temporarily unavailable (${res.status}). Please try again.`
        : `Request failed (${res.status})`;
    const err = new Error(data?.error || fallbackMsg);
    err.status = res.status;
    throw err;
  }
  return data ?? {};
}

export const ledgerApi = {
  async login(aliasName, password) {
    return requestDb(
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ aliasName, password })
      },
      false
    );
  },

  async register(name, aliasName, password) {
    return requestDb(
      '/auth/register',
      {
        method: 'POST',
        body: JSON.stringify({ name, aliasName, password })
      },
      false
    );
  },

  async fetchBootstrap() {
    return requestDb('/bootstrap');
  },

  async fetchEntitlements() {
    return requestDb('/me/entitlements');
  },

  async fetchProfile() {
    return requestDb('/profile', {
      method: 'GET'
    });
  },

  async createTransaction(payload) {
    return requestDb('/transactions', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async syncSmsTransactions(items) {
    return requestDb('/transactions/sms-sync', {
      method: 'POST',
      body: JSON.stringify({ items })
    });
  },

  async moveToTrash(id) {
    return requestDb(`/transactions/${id}/trash`, {
      method: 'PATCH'
    });
  },

  async restoreFromTrash(id) {
    return requestDb(`/transactions/${id}/restore`, {
      method: 'PATCH'
    });
  },

  async permanentDelete(id) {
    return requestDb(`/transactions/${id}`, {
      method: 'DELETE'
    });
  },

  async updateProfile(updates) {
    return requestDb('/profile', {
      method: 'PUT',
      body: JSON.stringify(updates)
    });
  },

  async deleteAccount(password) {
    return requestDb('/profile', {
      method: 'DELETE',
      body: JSON.stringify({ password })
    });
  },

  async addBank(bankPayload) {
    return requestDb('/profile/banks', {
      method: 'POST',
      body: JSON.stringify(bankPayload)
    });
  },

  async removeBank(bankId) {
    return requestDb(`/profile/banks/${bankId}`, {
      method: 'DELETE'
    });
  },

  async updateSettings(newSettings) {
    return requestDb('/settings', {
      method: 'PUT',
      body: JSON.stringify(newSettings)
    });
  },

  async fetchSupporters() {
    return requestDb('/support');
  },

  async submitUpiSupport(payload) {
    return requestDb('/support/upi', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async sendAnonymousContact(payload) {
    return requestDb('/support/contact', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async fetchMyMessages() {
    return requestDb('/support/contact/mine');
  },

  async fetchCreatorInbox(creatorKey) {
    return requestDb(
      '/support/contact',
      {
        method: 'GET',
        headers: { 'x-creator-key': creatorKey }
      },
      false
    );
  },

  async replyToInboxMessage(id, reply, creatorKey) {
    return requestDb(
      `/support/contact/${id}/reply`,
      {
        method: 'POST',
        headers: { 'x-creator-key': creatorKey },
        body: JSON.stringify({ reply })
      },
      false
    );
  },

  async markInboxMessageRead(id, creatorKey) {
    return requestDb(
      `/support/contact/${id}/read`,
      {
        method: 'PATCH',
        headers: { 'x-creator-key': creatorKey }
      },
      false
    );
  },

  async fetchNewsBanners() {
    return requestDb('/news');
  },

  async deleteInboxMessage(id, creatorKey) {
    return requestDb(
      `/support/contact/${id}`,
      {
        method: 'DELETE',
        headers: { 'x-creator-key': creatorKey }
      },
      false
    );
  }
};