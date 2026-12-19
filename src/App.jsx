import React, { useEffect, useState, useMemo, useCallback, useRef, lazy, Suspense } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import {
  Home,
  ReceiptText,
  Plus,
  User,
  MoreHorizontal,
  Settings,
  Trash2,
  Heart,
  Lock,
  DatabaseZap
} from 'lucide-react';
import { ledgerApi, setSessionToken, getSessionToken } from './services/ledgerApi';
import { NotebookPageTransition } from './components/MotionPrimitives';
import LoginScreen from './components/LoginScreen';
import ErrorBoundary from './components/ErrorBoundary';
import HomePage from './pages/HomePage';
import { THEMES, resolveThemePalette, applyThemePaletteToRoot } from './utils/themes';
import { parseSmsBatch } from './utils/smsParser';
import {
  isAndroidNative,
  checkNotificationAccess,
  getPendingBankAlerts,
  clearPendingBankAlerts,
  subscribeToBankAlerts
} from './utils/androidSmsBridge';

const TransactionsPage = lazy(() => import('./pages/TransactionsPage'));
const AddTransactionPage = lazy(() => import('./pages/AddTransactionPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const TrashPage = lazy(() => import('./pages/TrashPage'));
const CreatorPage = lazy(() => import('./pages/CreatorPage'));
const SmsSyncModal = lazy(() => import('./components/SmsSyncModal'));

const PRIMARY_DOCK_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'transactions', label: 'Ledger', icon: ReceiptText },
  { id: 'add', label: 'Add', icon: Plus, isCenter: true },
  { id: 'profile', label: 'Profile', icon: User }
];

const SECONDARY_PAGES = ['settings', 'trash', 'creator'];

function normalizeEntitlements(raw) {
  return {
    smsAutoSync: Boolean(raw?.smsAutoSync),
    customThemes: Boolean(raw?.customThemes),
    premiumVault: Boolean(raw?.premiumVault)
  };
}

function getLocalThemeOverrideKey(userId) {
  return userId ? `fintrack_theme_override_${userId}` : null;
}

function readLocalThemeOverride(userId) {
  try {
    const key = getLocalThemeOverrideKey(userId);
    if (!key || typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function writeLocalThemeOverride(userId, override) {
  try {
    const key = getLocalThemeOverrideKey(userId);
    if (!key || typeof localStorage === 'undefined') return;
    if (!override) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(override));
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function recomputeLedgerSummary(initialBalance, activeList) {
  let totalIncome = 0;
  let totalSpend = 0;
  for (const tx of activeList) {
    const amt = Number(tx.amount || 0);
    if (tx.type === 'income') totalIncome += amt;
    else totalSpend += amt;
  }
  const availableBalance = Number(initialBalance || 0) + totalIncome - totalSpend;
  return { availableBalance, totalSpend, totalIncome };
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(getSessionToken()));
  const [activePage, setActivePage] = useState('home');
  const [moreOpen, setMoreOpen] = useState(false);
  const [data, setData] = useState(null);
  const [profileBalance, setProfileBalance] = useState(null);
  const [isSmsModalOpen, setIsSmsModalOpen] = useState(false);
  const [newsBanners, setNewsBanners] = useState([]);
  const [loading, setLoading] = useState(() => Boolean(getSessionToken()));
  const [dbError, setDbError] = useState('');
  const [isLocked, setIsLocked] = useState(false);
  const [pinEntry, setPinEntry] = useState('');
  const [pinError, setPinError] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimerRef = useRef(null);
  const serverSupportsExtendedRef = useRef(false);
  const autoSyncInFlightRef = useRef(false);
  const existingSmsRefsRef = useRef(new Set());

  const showToast = useCallback((msg) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast(msg);
    toastTimerRef.current = setTimeout(() => {
      setToast('');
      toastTimerRef.current = null;
    }, 2500);
  }, []);

  const handleLogout = useCallback(() => {
    setSessionToken(null);
    setIsAuthenticated(false);
    setIsLocked(false);
    setMoreOpen(false);
    setIsSmsModalOpen(false);
    setPinEntry('');
    setPinError(false);
    setData(null);
    setProfileBalance(null);
    setNewsBanners([]);
    setDbError('');
    setActivePage('home');
    serverSupportsExtendedRef.current = false;
    showToast('Signed out & session cleared');
  }, [showToast]);

  const refreshData = useCallback(
    async (checkInitialLock = false) => {
      if (!getSessionToken()) {
        setLoading(false);
        return null;
      }
      try {
        setDbError('');
        const [boot, news] = await Promise.all([
          ledgerApi.fetchBootstrap(),
          ledgerApi.fetchNewsBanners().catch(() => [])
        ]);
        const ents = normalizeEntitlements(boot?.user?.entitlements);
        serverSupportsExtendedRef.current = Boolean(boot?.user?.settings?.customTheme);
        const localOverride = ents.customThemes ? readLocalThemeOverride(boot?.user?._id) : null;
        const mergedSettings = boot?.user?.settings
          ? {
              ...boot.user.settings,
              ...(boot.user.settings.theme !== 'custom' && localOverride ? localOverride : {})
            }
          : boot?.user?.settings;

        const normalizedBoot = boot?.user
          ? {
              ...boot,
              user: {
                ...boot.user,
                entitlements: ents,
                settings: mergedSettings
              }
            }
          : boot;

        setData(normalizedBoot);
        if (typeof normalizedBoot?.user?.availableBalance === 'number') {
          setProfileBalance(normalizedBoot.user.availableBalance);
        } else if (typeof normalizedBoot?.summary?.availableBalance === 'number') {
          setProfileBalance(normalizedBoot.summary.availableBalance);
        }
        setNewsBanners(Array.isArray(news) ? news : []);
        if (checkInitialLock && normalizedBoot?.user?.settings?.appLockEnabled) {
          setIsLocked(true);
        }
        return normalizedBoot;
      } catch (err) {
        if (err.status === 401) {
          handleLogout();
          return null;
        }
        setDbError(err.message || 'Unable to connect to MongoDB Atlas API');
        return null;
      } finally {
        setLoading(false);
      }
    },
    [handleLogout]
  );

  const refreshEntitlements = useCallback(async () => {
    if (!getSessionToken()) return null;

    try {
      const payload = await ledgerApi.fetchEntitlements();
      const nextEntitlements = normalizeEntitlements(payload?.entitlements);
      const nextTier = payload?.accountTier || 'free';

      setData((prev) => {
        if (!prev?.user) return prev;
        return {
          ...prev,
          user: {
            ...prev.user,
            accountTier: payload?.accountTier || prev.user.accountTier || 'free',
            entitlements: nextEntitlements
          }
        };
      });
      return { accountTier: nextTier, entitlements: nextEntitlements };
    } catch (err) {
      if (err?.status === 401) {
        handleLogout();
        return null;
      }
      return null;
    }
  }, [handleLogout]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let cancelled = false;
    (async () => {
      if (!cancelled) {
        await refreshData(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, refreshData]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const onFocus = () => {
      refreshEntitlements();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [isAuthenticated, refreshEntitlements]);

  useEffect(() => {
    const refs = new Set();
    if (data?.transactions) {
      for (const t of data.transactions) {
        if (t.smsRef) refs.add(t.smsRef);
      }
    }
    if (data?.trash) {
      for (const t of data.trash) {
        if (t.smsRef) refs.add(t.smsRef);
      }
    }
    existingSmsRefsRef.current = refs;
  }, [data?.transactions, data?.trash]);

  const syncAndroidPendingAlerts = useCallback(
    async (explicitAlerts = null) => {
      if (!isAndroidNative() || autoSyncInFlightRef.current || !getSessionToken()) return 0;
      autoSyncInFlightRef.current = true;
      try {
        const enabled = await checkNotificationAccess();
        if (!enabled) return 0;

        const rawAlerts = Array.isArray(explicitAlerts)
          ? explicitAlerts
          : await getPendingBankAlerts();
        if (!rawAlerts || rawAlerts.length === 0) return 0;

        const parsed = parseSmsBatch(rawAlerts);
        const newItems = parsed.filter((item) => !existingSmsRefsRef.current.has(item.smsRef));
        const alertIds = rawAlerts.map((a) => a.id).filter(Boolean);

        if (newItems.length === 0) {
          if (alertIds.length > 0) {
            await clearPendingBankAlerts(alertIds);
          }
          return 0;
        }

        const res = await ledgerApi.syncSmsTransactions(newItems);
        const added = Array.isArray(res?.added) ? res.added : [];
        if (alertIds.length > 0) {
          await clearPendingBankAlerts(alertIds);
        }

        if (added.length > 0) {
          setData((prev) => {
            if (!prev) return prev;
            const prevIds = new Set((prev.transactions || []).map((t) => String(t._id)));
            const fresh = added.filter((t) => !prevIds.has(String(t._id)));
            if (fresh.length === 0) return prev;
            const nextTransactions = [...fresh, ...(prev.transactions || [])].sort(
              (a, b) => new Date(b.date) - new Date(a.date)
            );
            const nextSummary = recomputeLedgerSummary(
              prev.user?.initialBalance,
              nextTransactions
            );
            setProfileBalance(nextSummary.availableBalance);
            return {
              ...prev,
              user: { ...prev.user, availableBalance: nextSummary.availableBalance },
              summary: nextSummary,
              transactions: nextTransactions
            };
          });
          showToast(
            `Auto-parsed ${added.length} bank/UPI alert${added.length > 1 ? 's' : ''}`
          );
        }
        return added.length;
      } catch {
        // Keep alerts queued in native store so they retry cleanly later
        return 0;
      } finally {
        autoSyncInFlightRef.current = false;
      }
    },
    [showToast]
  );

  const canAutoSyncSms = Boolean(
    isAuthenticated && data?.user?.entitlements?.smsAutoSync && !isLocked
  );

  useEffect(() => {
    if (!canAutoSyncSms || !isAndroidNative()) return undefined;

    syncAndroidPendingAlerts();
    const onResume = () => {
      if (document.visibilityState === 'visible') {
        syncAndroidPendingAlerts();
      }
    };
    const unsubscribe = subscribeToBankAlerts((alert) => {
      syncAndroidPendingAlerts([alert]);
    });
    document.addEventListener('visibilitychange', onResume);
    window.addEventListener('focus', onResume);

    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', onResume);
      window.removeEventListener('focus', onResume);
    };
  }, [canAutoSyncSms, syncAndroidPendingAlerts]);

  useEffect(() => {
    const s = data?.user?.settings;
    const canUseCustomThemes = Boolean(data?.user?.entitlements?.customThemes);
    const rawRequested = s?.theme || 'paper';
    const requestedTheme = rawRequested === 'blueprint' ? 'orange' : rawRequested;
    const activeThemeKey =
      requestedTheme === 'paper' || canUseCustomThemes
        ? requestedTheme === 'custom' || THEMES[requestedTheme]
          ? requestedTheme
          : 'paper'
        : 'paper';

    const palette = resolveThemePalette(activeThemeKey, s?.customTheme);
    applyThemePaletteToRoot(activeThemeKey, palette, s);
  }, [data?.user?.settings, data?.user?.entitlements?.customThemes]);

  const patternClass = useMemo(() => {
    const pat = data?.user?.settings?.paperPattern || 'plain';
    return `pattern-${pat}`;
  }, [data?.user?.settings?.paperPattern]);

  const existingSmsRefs = useMemo(
    () =>
      [...(data?.transactions || []), ...(data?.trash || [])]
        .map((t) => t.smsRef)
        .filter(Boolean),
    [data?.transactions, data?.trash]
  );

  const runDbAction = async (actionFn, successMessage) => {
    try {
      const result = await actionFn();
      await refreshData();
      if (successMessage) showToast(successMessage);
      return result;
    } catch (err) {
      if (err.status === 401) {
        handleLogout();
        return null;
      }
      showToast(err.message || 'Database write failed');
      throw err;
    }
  };

  const handleAuthSubmit = async ({ mode, name, aliasName, password }) => {
    const authRes =
      mode === 'register'
        ? await ledgerApi.register(name, aliasName, password)
        : await ledgerApi.login(aliasName, password);

    setSessionToken(authRes.token);
    setIsAuthenticated(true);
    setLoading(true);
    await refreshData(true);
    showToast(`Signed in as ${authRes.user.aliasName}`);
  };

  if (loading) {
    return (
      <div className={`min-h-screen ${patternClass} flex items-center justify-center font-hand text-3xl`}>
        Opening FinTrack...
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className={`min-h-screen ${patternClass}`}>
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ y: -30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -30, opacity: 0 }}
              className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[var(--fintrack-obsidian)] text-[var(--fintrack-lime)] font-bold text-xs shadow-lg"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
        <LoginScreen onLoginSuccess={handleAuthSubmit} />
      </div>
    );
  }

  if (dbError && !data) {
    return (
      <div className={`min-h-screen ${patternClass} safe-area-top flex items-center justify-center p-4`}>
        <div className="fintrack-card max-w-md w-full p-6 text-center space-y-4">
          <div className="h-12 w-12 mx-auto rounded-2xl bg-[var(--fintrack-obsidian)] text-[var(--fintrack-lime)] flex items-center justify-center">
            <DatabaseZap className="h-6 w-6" />
          </div>
          <h1 className="font-hand text-3xl font-bold">Connection Unavailable</h1>
          <p className="text-xs text-[var(--fintrack-muted)]">{dbError}</p>
          <p className="text-xs">
            Please check your internet connection and try again.
          </p>
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                refreshData(true);
              }}
              className="fintrack-btn px-5 py-2.5 bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] font-bold text-xs cursor-pointer"
            >
              Retry Connection
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="fintrack-btn px-4 py-2.5 bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] font-bold text-xs cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const { user, summary, transactions, trash } = data;
  const currency = user.settings?.currencySymbol || '₹';
  const isSecondaryActive = SECONDARY_PAGES.includes(activePage);
  const smsUnlocked = Boolean(user?.entitlements?.smsAutoSync);

  if (isLocked) {
    const handleUnlock = (e) => {
      e.preventDefault();
      if (pinEntry === (user.settings?.appLockPin || '1234')) {
        setIsLocked(false);
        setPinEntry('');
        setPinError(false);
      } else {
        setPinError(true);
        setPinEntry('');
      }
    };

    return (
      <div className={`min-h-screen ${patternClass} flex items-center justify-center p-4`}>
        <motion.form
          initial={{ scale: 0.94, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          onSubmit={handleUnlock}
          className="fintrack-card max-w-sm w-full p-7 text-center space-y-5"
        >
          <div className="h-14 w-14 mx-auto rounded-2xl bg-[var(--fintrack-obsidian)] text-[var(--fintrack-lime)] flex items-center justify-center">
            <Lock className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-hand text-4xl font-bold">FinTrack Locked</h1>
            <p className="text-xs text-[var(--fintrack-muted)] mt-1">
              Enter your 4-digit App Lock PIN
            </p>
          </div>
          <input
            type="password"
            maxLength={4}
            autoFocus
            value={pinEntry}
            onChange={(e) => setPinEntry(e.target.value.replace(/\D/g, ''))}
            className="w-full py-3 text-center font-mono-num text-3xl tracking-[0.55em] rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] focus:outline-none"
          />
          {pinError && <p className="text-xs font-bold text-rose-600">Incorrect PIN. Try again.</p>}
          <button
            type="submit"
            className="w-full fintrack-btn py-3 bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] font-extrabold text-sm cursor-pointer"
          >
            Unlock FinTrack
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full text-xs font-bold text-[var(--fintrack-muted)] hover:text-[var(--fintrack-ink)] cursor-pointer"
          >
            Switch Account / Sign Out
          </button>
        </motion.form>
      </div>
    );
  }

  const handleOpenSmsSync = async () => {
    if (smsUnlocked) {
      setIsSmsModalOpen(true);
      return;
    }

    const refreshed = await refreshEntitlements();
    const latestUnlocked = Boolean(refreshed?.entitlements?.smsAutoSync);

    if (!latestUnlocked) {
      showToast('SMS Auto-Fetch is not enabled for this account.');
      return;
    }

    setIsSmsModalOpen(true);
  };

  const handleImportSmsTransactions = async (items) => {
    const res = await runDbAction(() => ledgerApi.syncSmsTransactions(items));
    if (res) {
      const addedCount = Array.isArray(res.added) ? res.added.length : 0;
      const skippedCount = Number(res.skipped || 0);
      if (addedCount > 0) {
        showToast(
          `Imported ${addedCount} SMS ${addedCount === 1 ? 'entry' : 'entries'}${
            skippedCount > 0 ? ` (${skippedCount} skipped)` : ''
          }`
        );
      } else {
        showToast('All selected SMS entries were already in your ledger');
      }
    }
    return res;
  };

  const handleAddTransaction = async (payload) => {
    try {
      const created = await ledgerApi.createTransaction(payload);
      setData((prev) => {
        if (!prev) return prev;
        const nextTransactions = [created, ...(prev.transactions || [])];
        const nextSummary = recomputeLedgerSummary(prev.user?.initialBalance, nextTransactions);
        setProfileBalance(nextSummary.availableBalance);
        return {
          ...prev,
          user: { ...prev.user, availableBalance: nextSummary.availableBalance },
          summary: nextSummary,
          transactions: nextTransactions
        };
      });
      setActivePage('home');
      showToast('Transaction saved');
    } catch (err) {
      if (err.status === 401) {
        handleLogout();
        return;
      }
      showToast(err.message || 'Database write failed');
      throw err;
    }
  };

  const handleDeleteTransaction = async (id) => {
    const snapshot = data;
    setData((prev) => {
      if (!prev) return prev;
      const target = (prev.transactions || []).find((t) => t._id === id);
      if (!target) return prev;
      const nextTransactions = prev.transactions.filter((t) => t._id !== id);
      const trashedItem = { ...target, isDeleted: true, deletedAt: new Date().toISOString() };
      const nextTrash = [trashedItem, ...(prev.trash || [])];
      const nextSummary = recomputeLedgerSummary(prev.user?.initialBalance, nextTransactions);
      setProfileBalance(nextSummary.availableBalance);
      return {
        ...prev,
        user: { ...prev.user, availableBalance: nextSummary.availableBalance },
        summary: nextSummary,
        transactions: nextTransactions,
        trash: nextTrash
      };
    });

    try {
      await ledgerApi.moveToTrash(id);
      showToast('Moved to Trash');
    } catch (err) {
      setData(snapshot);
      if (typeof snapshot?.user?.availableBalance === 'number') {
        setProfileBalance(snapshot.user.availableBalance);
      }
      if (err.status === 401) {
        handleLogout();
        return;
      }
      showToast(err.message || 'Failed to move to Trash');
    }
  };

  const handleRestoreTransaction = async (id) => {
    const snapshot = data;
    setData((prev) => {
      if (!prev) return prev;
      const target = (prev.trash || []).find((t) => t._id === id);
      if (!target) return prev;
      const nextTrash = prev.trash.filter((t) => t._id !== id);
      const restoredItem = { ...target, isDeleted: false, deletedAt: null };
      const nextTransactions = [restoredItem, ...(prev.transactions || [])].sort(
        (a, b) => new Date(b.date) - new Date(a.date)
      );
      const nextSummary = recomputeLedgerSummary(prev.user?.initialBalance, nextTransactions);
      setProfileBalance(nextSummary.availableBalance);
      return {
        ...prev,
        user: { ...prev.user, availableBalance: nextSummary.availableBalance },
        summary: nextSummary,
        transactions: nextTransactions,
        trash: nextTrash
      };
    });

    try {
      await ledgerApi.restoreFromTrash(id);
      showToast('Restored from Trash');
    } catch (err) {
      setData(snapshot);
      if (typeof snapshot?.user?.availableBalance === 'number') {
        setProfileBalance(snapshot.user.availableBalance);
      }
      if (err.status === 401) {
        handleLogout();
        return;
      }
      showToast(err.message || 'Failed to restore transaction');
    }
  };

  const handlePermanentDelete = async (id) => {
    const snapshot = data;
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        trash: (prev.trash || []).filter((t) => t._id !== id)
      };
    });

    try {
      await ledgerApi.permanentDelete(id);
      showToast('Permanently deleted');
    } catch (err) {
      setData(snapshot);
      if (err.status === 401) {
        handleLogout();
        return;
      }
      showToast(err.message || 'Failed to delete transaction');
    }
  };

  const handleUpdateProfile = async (updates) => {
    const res = await runDbAction(() => ledgerApi.updateProfile(updates), 'Profile saved');
    if (res?.user) {
      setData((prev) =>
        prev
          ? {
              ...prev,
              user: { ...prev.user, ...res.user },
              summary: res.summary || prev.summary
            }
          : prev
      );
      if (typeof res.user.availableBalance === 'number') {
        setProfileBalance(res.user.availableBalance);
      }
    }
    return res;
  };

  const handleProfileBalanceChange = (nextBalance, updatedUser) => {
    setProfileBalance(nextBalance);
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        user: updatedUser
          ? { ...prev.user, ...updatedUser, availableBalance: nextBalance }
          : { ...prev.user, availableBalance: nextBalance },
        summary: prev.summary ? { ...prev.summary, availableBalance: nextBalance } : prev.summary
      };
    });
  };

  const handleAddBank = async (bank) => {
    try {
      const updatedBanks = await ledgerApi.addBank(bank);
      setData((prev) =>
        prev
          ? {
              ...prev,
              user: { ...prev.user, banks: updatedBanks }
            }
          : prev
      );
      showToast('Bank account saved');
      return updatedBanks;
    } catch (err) {
      if (err.status === 401) {
        handleLogout();
        return null;
      }
      showToast(err.message || 'Failed to add bank account');
      throw err;
    }
  };

  const handleRemoveBank = async (bankId) => {
    try {
      const updatedBanks = await ledgerApi.removeBank(bankId);
      setData((prev) =>
        prev
          ? {
              ...prev,
              user: { ...prev.user, banks: updatedBanks }
            }
          : prev
      );
      showToast('Bank account removed');
      return updatedBanks;
    } catch (err) {
      if (err.status === 401) {
        handleLogout();
        return null;
      }
      showToast(err.message || 'Failed to remove bank account');
      throw err;
    }
  };

  const handleUpdateSettings = async (newSettings) => {
    const userId = data?.user?._id;
    const previousSettings = data?.user?.settings;
    const nextMergedSettings = { ...(previousSettings || {}), ...newSettings };
    const supportsExtendedThemes = serverSupportsExtendedRef.current;

    const rollbackSettings = () => {
      setData((prev) =>
        prev && previousSettings
          ? { ...prev, user: { ...prev.user, settings: previousSettings } }
          : prev
      );
    };

    const applySavedSettings = (saved) => {
      if (saved?.customTheme) {
        serverSupportsExtendedRef.current = true;
      }
      const localOverride =
        saved?.theme !== 'custom' && data?.user?.entitlements?.customThemes
          ? readLocalThemeOverride(userId)
          : null;
      const merged = saved ? { ...saved, ...(localOverride || {}) } : nextMergedSettings;
      setData((prev) =>
        prev ? { ...prev, user: { ...prev.user, settings: merged } } : prev
      );
      return merged;
    };

    const persistCustomLocally = () => {
      const localOverride = {
        theme: 'custom',
        customTheme: newSettings.customTheme || nextMergedSettings.customTheme
      };
      writeLocalThemeOverride(userId, localOverride);
      showToast('Custom theme saved on this device');
      return nextMergedSettings;
    };

    setData((prev) =>
      prev ? { ...prev, user: { ...prev.user, settings: nextMergedSettings } } : prev
    );

    if (!supportsExtendedThemes && (newSettings.theme === 'custom' || newSettings.customTheme !== undefined)) {
      if (!data?.user?.entitlements?.customThemes) {
        rollbackSettings();
        const err = new Error('Custom themes require admin access.');
        showToast(err.message);
        throw err;
      }
      return persistCustomLocally();
    }

    const wirePayload =
      !supportsExtendedThemes && newSettings.theme === 'orange'
        ? { ...newSettings, theme: 'blueprint' }
        : newSettings;

    try {
      const saved = await ledgerApi.updateSettings(wirePayload);
      if (wirePayload.theme && wirePayload.theme !== 'custom') {
        writeLocalThemeOverride(userId, null);
      } else if (wirePayload.theme === 'custom' && saved?.theme === 'custom') {
        writeLocalThemeOverride(userId, null);
      }
      const merged = applySavedSettings(saved);
      showToast('Settings updated');
      return merged;
    } catch (err) {
      if (err.status === 400 && wirePayload.theme === 'orange') {
        try {
          const saved = await ledgerApi.updateSettings({ ...wirePayload, theme: 'blueprint' });
          writeLocalThemeOverride(userId, null);
          const merged = applySavedSettings(saved);
          showToast('Settings updated');
          return merged;
        } catch {
          // Fall through to rollback below
        }
      }

      if (
        err.status === 400 &&
        (newSettings.theme === 'custom' || newSettings.customTheme !== undefined) &&
        data?.user?.entitlements?.customThemes
      ) {
        serverSupportsExtendedRef.current = false;
        return persistCustomLocally();
      }

      rollbackSettings();
      if (err.status === 401) {
        handleLogout();
        return null;
      }
      showToast(err.message || 'Failed to update settings');
      throw err;
    }
  };

  const handleDeleteAccount = async (password) => {
    const userId = data?.user?._id;
    await ledgerApi.deleteAccount(password);
    writeLocalThemeOverride(userId, null);
    setSessionToken(null);
    setIsAuthenticated(false);
    setIsLocked(false);
    setMoreOpen(false);
    setIsSmsModalOpen(false);
    setPinEntry('');
    setPinError(false);
    setData(null);
    setProfileBalance(null);
    setNewsBanners([]);
    setDbError('');
    setActivePage('home');
    serverSupportsExtendedRef.current = false;
    showToast('Account and data permanently deleted');
  };

  const handleSendAnonymousContact = async (payload) => {
    try {
      await ledgerApi.sendAnonymousContact(payload);
      showToast('Anonymous message sent to creator');
    } catch (err) {
      if (err.status === 401) {
        handleLogout();
        return;
      }
      showToast(err.message || 'Failed to send message');
      throw err;
    }
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className={`min-h-screen ${patternClass} safe-area-top pb-28`}>
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ y: -24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -24, opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[var(--fintrack-obsidian)] text-[var(--fintrack-lime)] font-bold text-xs shadow-lg"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="w-full max-w-md sm:max-w-2xl lg:max-w-4xl mx-auto px-3.5 sm:px-6 pt-4 sm:pt-6">
        <main>
          <ErrorBoundary key={activePage}>
            <Suspense fallback={null}>
              <NotebookPageTransition pageKey={activePage}>
              {activePage === 'home' && (
                <HomePage
                  user={user}
                  summary={summary}
                  profileBalance={profileBalance}
                  transactions={transactions}
                  currency={currency}
                  newsBanners={newsBanners}
                  onOpenSmsSync={handleOpenSmsSync}
                  onNavigate={(page) => {
                    setMoreOpen(false);
                    setActivePage(page);
                  }}
                />
              )}
              {activePage === 'transactions' && (
                <TransactionsPage
                  transactions={transactions}
                  currency={currency}
                  onDeleteTransaction={handleDeleteTransaction}
                  onOpenSmsSync={handleOpenSmsSync}
                />
              )}
              {activePage === 'add' && (
                <AddTransactionPage
                  currency={currency}
                  onAddTransaction={handleAddTransaction}
                />
              )}
              {activePage === 'profile' && (
                <ProfilePage
                  key={user._id}
                  user={user}
                  currency={currency}
                  onUpdateProfile={handleUpdateProfile}
                  onAddBank={handleAddBank}
                  onRemoveBank={handleRemoveBank}
                  onLogout={handleLogout}
                  onDeleteAccount={handleDeleteAccount}
                  onProfileBalanceChange={handleProfileBalanceChange}
                />
              )}
              {activePage === 'settings' && (
                <SettingsPage
                  user={user}
                  settings={user.settings}
                  onUpdateSettings={handleUpdateSettings}
                />
              )}
              {activePage === 'trash' && (
                <TrashPage
                  trashItems={trash}
                  currency={currency}
                  onRestoreTransaction={handleRestoreTransaction}
                  onPermanentDelete={handlePermanentDelete}
                />
              )}
              {activePage === 'creator' && (
                <CreatorPage
                  user={user}
                  onSendAnonymousContact={handleSendAnonymousContact}
                />
              )}
            </NotebookPageTransition>
          </Suspense>
          </ErrorBoundary>
        </main>
      </div>

      <ErrorBoundary>
        <Suspense fallback={null}>
          {isSmsModalOpen && (
            <SmsSyncModal
              isOpen={isSmsModalOpen}
              onClose={() => setIsSmsModalOpen(false)}
              onImportTransactions={handleImportSmsTransactions}
              currency={currency}
              existingSmsRefs={existingSmsRefs}
            />
          )}
        </Suspense>
      </ErrorBoundary>

      {/* CLEAN 5-SLOT BOTTOM ACCESSIBILITY DOCK + EXPANDABLE MORE MENU */}
      <nav
        aria-label="FinTrack Bottom Navigation"
        className="fixed bottom-4 sm:bottom-5 safe-area-bottom inset-x-0 z-40 flex flex-col items-center px-3 pointer-events-none"
      >
        <AnimatePresence>
          {moreOpen && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              className="pointer-events-auto mb-2.5 fintrack-obsidian-card p-1.5 flex items-center gap-1.5 shadow-2xl border border-white/10"
            >
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => {
                  setActivePage('settings');
                  setMoreOpen(false);
                }}
                className={`min-h-10 px-3.5 rounded-full flex items-center gap-1.5 text-xs font-bold transition cursor-pointer ${
                  activePage === 'settings'
                    ? 'bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)]'
                    : 'text-[var(--fintrack-obsidian-ink)]/80 hover:text-[var(--fintrack-obsidian-ink)]'
                }`}
              >
                <Settings className="h-4 w-4 shrink-0" />
                <span>Settings</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => {
                  setActivePage('trash');
                  setMoreOpen(false);
                }}
                className={`min-h-10 px-3.5 rounded-full flex items-center gap-1.5 text-xs font-bold transition cursor-pointer ${
                  activePage === 'trash'
                    ? 'bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)]'
                    : 'text-[var(--fintrack-obsidian-ink)]/80 hover:text-[var(--fintrack-obsidian-ink)]'
                }`}
              >
                <Trash2 className="h-4 w-4 shrink-0" />
                <span>Trash</span>
                {trash.length > 0 && (
                  <span className="h-4 min-w-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-mono-num flex items-center justify-center">
                    {trash.length}
                  </span>
                )}
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => {
                  setActivePage('creator');
                  setMoreOpen(false);
                }}
                className={`min-h-10 px-3.5 rounded-full flex items-center gap-1.5 text-xs font-bold transition cursor-pointer ${
                  activePage === 'creator'
                    ? 'bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)]'
                    : 'text-[var(--fintrack-obsidian-ink)]/80 hover:text-[var(--fintrack-obsidian-ink)]'
                }`}
              >
                <Heart className="h-4 w-4 shrink-0" />
                <span>Creator</span>
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="pointer-events-auto fintrack-obsidian-card px-2 py-1.5 sm:px-3 sm:py-2 flex items-center gap-1.5 sm:gap-2 shadow-2xl border border-white/10">
          {PRIMARY_DOCK_ITEMS.map(({ id, label, icon: Icon, isCenter }) => {
            const active = activePage === id && !moreOpen;

            if (isCenter) {
              return (
                <motion.button
                  key={id}
                  type="button"
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => {
                    setMoreOpen(false);
                    setActivePage(id);
                  }}
                  aria-label="Add Transaction"
                  className="h-11 w-11 sm:h-12 sm:w-12 rounded-full bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] flex items-center justify-center shadow-md fintrack-btn cursor-pointer shrink-0 mx-0.5"
                >
                  <Icon className="h-5 w-5 sm:h-6 sm:w-6 stroke-[2.75]" />
                </motion.button>
              );
            }

            return (
              <motion.button
                key={id}
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => {
                  setMoreOpen(false);
                  setActivePage(id);
                }}
                aria-label={label}
                className={`min-h-11 px-3 sm:px-4 rounded-full flex items-center gap-1.5 text-xs font-bold transition cursor-pointer shrink-0 ${
                  active
                    ? 'bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)]'
                    : 'text-[var(--fintrack-obsidian-ink)]/75 hover:text-[var(--fintrack-obsidian-ink)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">{label}</span>
              </motion.button>
            );
          })}

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => setMoreOpen((prev) => !prev)}
            aria-label="More pages: Settings, Trash, Creator"
            aria-expanded={moreOpen}
            className={`relative min-h-11 px-3 sm:px-4 rounded-full flex items-center gap-1.5 text-xs font-bold transition cursor-pointer shrink-0 ${
              moreOpen || isSecondaryActive
                ? 'bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)]'
                : 'text-[var(--fintrack-obsidian-ink)]/75 hover:text-[var(--fintrack-obsidian-ink)]'
            }`}
          >
            <MoreHorizontal className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">
              {isSecondaryActive
                ? activePage === 'settings'
                  ? 'Settings'
                  : activePage === 'trash'
                  ? 'Trash'
                  : 'Creator'
                : 'More'}
            </span>
            {trash.length > 0 && (
              <span className="h-4 min-w-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-mono-num flex items-center justify-center">
                {trash.length}
              </span>
            )}
          </motion.button>
        </div>
      </nav>
    </div>
    </MotionConfig>
  );
}