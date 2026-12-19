import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Smartphone,
  Sparkles,
  Check,
  X,
  ArrowDownLeft,
  ArrowUpRight,
  FlaskConical,
  PlusCircle,
  BellRing,
  RefreshCw
} from 'lucide-react';
import { parseTransactionSms } from '../utils/smsParser';
import {
  isAndroidNative,
  checkNotificationAccess,
  openNotificationAccessSettings,
  getPendingBankAlerts,
  clearPendingBankAlerts
} from '../utils/androidSmsBridge';

const SAMPLE_INDIAN_SMS = [
  {
    id: 'sample_1',
    address: 'VM-HDFCBK',
    date: Date.now() - 3600 * 1000 * 5,
    body: 'Sent Rs.240.00 from HDFC Bank A/C *4821 to Swiggy on 16-12-26. Ref 635019284710. Avl Bal Rs.18,450.00'
  },
  {
    id: 'sample_2',
    address: 'JM-SBIINB',
    date: Date.now() - 3600 * 1000 * 18,
    body: 'Acct XX9042 debited for INR 1,150.00 on 15-12-26 towards IRCTC Ticketing. UTR 435098123456.'
  },
  {
    id: 'sample_3',
    address: 'AX-ICICIB',
    date: Date.now() - 3600 * 1000 * 36,
    body: 'Acct XX3310 credited with Rs.6,500.00 on 14-12-26 from Freelance Client via UPI. Ref 434987654321.'
  }
];

export default function SmsSyncModal({
  isOpen,
  onClose,
  onImportTransactions,
  currency = '₹',
  existingSmsRefs = []
}) {
  const [rawSmsText, setRawSmsText] = useState('');
  const [senderLabel, setSenderLabel] = useState('VM-HDFCBK');
  const [candidates, setCandidates] = useState([]);
  const [selectedIds, setSelectedIds] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [androidEnabled, setAndroidEnabled] = useState(false);
  const [scanningNative, setScanningNative] = useState(false);
  const [nativeAlertIds, setNativeAlertIds] = useState([]);
  const isAndroid = isAndroidNative();
  const existingRefsRef = useRef(existingSmsRefs);

  useEffect(() => {
    existingRefsRef.current = existingSmsRefs;
  }, [existingSmsRefs]);

  const loadCandidatesFromList = useCallback((smsList) => {
    const seenExisting = new Set(existingRefsRef.current);
    const parsedItems = [];
    const seenIds = new Set();
    for (const msg of smsList) {
      const parsed = parseTransactionSms(msg?.body, msg?.date, msg?.id);
      if (parsed && !seenIds.has(parsed.smsRef)) {
        seenIds.add(parsed.smsRef);
        const isDuplicate = seenExisting.has(parsed.smsRef);
        parsedItems.push({
          ...parsed,
          id: parsed.smsRef,
          isDuplicate
        });
      }
    }
    setCandidates(parsedItems);

    const initialSelection = {};
    parsedItems.forEach((item) => {
      initialSelection[item.id] = !item.isDuplicate;
    });
    setSelectedIds(initialSelection);
    setStatusMsg(
      parsedItems.length > 0
        ? `Parsed ${parsedItems.length} transaction alert${parsedItems.length > 1 ? 's' : ''}.`
        : 'No bank or UPI expense/income alerts detected.'
    );
  }, []);

  const refreshAndroidStatus = useCallback(async () => {
    if (!isAndroid) return;
    setScanningNative(true);
    try {
      const enabled = await checkNotificationAccess();
      setAndroidEnabled(enabled);
      if (enabled) {
        const alerts = await getPendingBankAlerts();
        setNativeAlertIds(alerts.map((a) => a.id).filter(Boolean));
        if (alerts.length > 0) {
          loadCandidatesFromList(alerts);
        }
      }
    } finally {
      setScanningNative(false);
    }
  }, [isAndroid, loadCandidatesFromList]);

  useEffect(() => {
    if (!isOpen || !isAndroid) return undefined;
    let cancelled = false;
    const runScan = async () => {
      try {
        const enabled = await checkNotificationAccess();
        if (cancelled) return;
        setAndroidEnabled(enabled);
        if (enabled) {
          const alerts = await getPendingBankAlerts();
          if (cancelled) return;
          setNativeAlertIds(alerts.map((a) => a.id).filter(Boolean));
          if (alerts.length > 0) {
            loadCandidatesFromList(alerts);
          }
        }
      } catch {
        // Ignore bridge errors
      }
    };
    runScan();
    window.addEventListener('focus', runScan);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', runScan);
    };
  }, [isOpen, isAndroid, loadCandidatesFromList]);

  const handleParseCustomSms = (e) => {
    e.preventDefault();
    if (!rawSmsText.trim()) return;

    let blocks = rawSmsText
      .split(/\r?\n\s*\r?\n/)
      .map((b) => b.trim())
      .filter(Boolean);

    if (blocks.length === 1) {
      const singleLines = blocks[0]
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const amountLineCount = singleLines.filter((l) =>
        /(?:rs\.?|inr|₹)\s*[0-9]|\b(?:debited|credited)\s+(?:by|with|for)\s+[0-9]/i.test(l)
      ).length;
      if (amountLineCount > 1) {
        blocks = singleLines;
      }
    }

    const msgs = blocks.map((body, idx) => ({
      id: `manual_sms_${Date.now()}_${idx}`,
      address: senderLabel.trim() || 'BANK-ALERT',
      date: Date.now(),
      body
    }));

    loadCandidatesFromList(msgs);
  };

  const handleLoadSamples = () => {
    loadCandidatesFromList(SAMPLE_INDIAN_SMS);
  };

  const toggleItem = (id) => {
    setSelectedIds((prev) => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const selectedItems = candidates.filter((item) => selectedIds[item.id]);

  const handleConfirmImport = async () => {
    if (selectedItems.length === 0 || submitting) return;
    setSubmitting(true);
    setStatusMsg('');
    try {
      await onImportTransactions?.(selectedItems);
      if (nativeAlertIds.length > 0) {
        await clearPendingBankAlerts(nativeAlertIds);
        setNativeAlertIds([]);
      }
      setCandidates([]);
      setSelectedIds({});
      setRawSmsText('');
      onClose?.();
    } catch (err) {
      setStatusMsg(err.message || 'Could not import SMS transactions.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-5"
        >
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="w-full max-w-xl fintrack-card p-5 sm:p-6 max-h-[88vh] overflow-y-auto space-y-4"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] flex items-center justify-center shrink-0">
                  <Smartphone className="h-5 w-5 stroke-[2.4]" />
                </div>
                <div>
                  <h2 className="font-hand text-3xl font-bold leading-none">
                    SMS Auto-Fetch
                  </h2>
                  <p className="text-xs text-[var(--fintrack-muted)] mt-1">
                    {isAndroid
                      ? 'Automatic bank & UPI alert detection or manual paste'
                      : 'Paste bank or UPI SMS alerts below to import entries'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close SMS sync modal"
                className="h-9 w-9 rounded-full bg-[var(--fintrack-canvas)] flex items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Android Notification Auto-Detect Card */}
            {isAndroid && (
              <div className="p-3.5 rounded-2xl bg-[var(--fintrack-obsidian)] text-[var(--fintrack-obsidian-ink)] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <BellRing className="h-4 w-4 text-[var(--fintrack-lime)] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold">
                      {androidEnabled ? 'Auto-Parse Active' : 'Enable Automatic Alert Parsing'}
                    </p>
                    <p className="text-[11px] opacity-75">
                      {androidEnabled
                        ? 'Incoming bank & UPI notifications auto-parse when FinTrack opens.'
                        : 'Allow Notification Access so FinTrack reads bank/UPI alerts automatically.'}
                    </p>
                  </div>
                </div>

                {androidEnabled ? (
                  <button
                    type="button"
                    disabled={scanningNative}
                    onClick={refreshAndroidStatus}
                    className="fintrack-btn px-3 py-1.5 bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${scanningNative ? 'animate-spin' : ''}`} />
                    <span>{scanningNative ? 'Scanning...' : 'Scan Now'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openNotificationAccessSettings()}
                    className="fintrack-btn px-3 py-1.5 bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] text-xs font-extrabold cursor-pointer shrink-0"
                  >
                    Enable Access
                  </button>
                )}
              </div>
            )}

            {/* Quick Sample Button */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[var(--fintrack-canvas)]">
              <span className="text-xs text-[var(--fintrack-muted)]">
                Test parser with sample HDFC, SBI &amp; ICICI SMS alerts:
              </span>
              <button
                type="button"
                onClick={handleLoadSamples}
                className="fintrack-btn px-3 py-1.5 bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                <span>Load Sample SMS</span>
              </button>
            </div>

            {/* Paste SMS Form */}
            <form onSubmit={handleParseCustomSms} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase mb-1 text-[var(--fintrack-muted)]">
                    Sender ID
                  </label>
                  <input
                    type="text"
                    value={senderLabel}
                    onChange={(e) => setSenderLabel(e.target.value)}
                    placeholder="VM-HDFCBK"
                    className="w-full px-3.5 py-2 rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] font-mono-num text-xs font-bold focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2 flex items-end">
                  <button
                    type="submit"
                    className="w-full fintrack-btn py-2 px-4 bg-[var(--fintrack-obsidian)] text-[var(--fintrack-obsidian-ink)] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[var(--fintrack-lime)]" />
                    <span>Parse SMS Text</span>
                  </button>
                </div>
              </div>

              <textarea
                rows={3}
                value={rawSmsText}
                onChange={(e) => setRawSmsText(e.target.value)}
                placeholder="Paste bank or UPI SMS alert here (separate multiple SMS with a blank line)..."
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] font-sketch text-lg focus:outline-none resize-none"
              />
            </form>

            {statusMsg && (
              <p className="text-xs font-bold text-[var(--fintrack-muted)]">{statusMsg}</p>
            )}

            {/* Parsed Candidates Review List */}
            {candidates.length > 0 && (
              <div className="space-y-2.5 pt-1">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--fintrack-muted)]">
                  Review Detected Entries ({selectedItems.length} selected)
                </p>

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {candidates.map((item) => {
                    const checked = !!selectedIds[item.id];
                    const isCredit = item.type === 'income';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleItem(item.id)}
                        className={`w-full p-3.5 rounded-2xl text-left transition flex items-center justify-between gap-3 border cursor-pointer ${
                          checked
                            ? 'bg-[var(--fintrack-canvas)] border-[var(--fintrack-ink)]/30'
                            : 'bg-[var(--fintrack-canvas)]/50 border-transparent opacity-65'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`h-7 w-7 rounded-xl flex items-center justify-center shrink-0 ${
                              checked
                                ? 'bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)]'
                                : 'bg-[var(--fintrack-card)] text-[var(--fintrack-muted)]'
                            }`}
                          >
                            {checked && <Check className="h-4 w-4 stroke-[2.8]" />}
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              {isCredit ? (
                                <ArrowDownLeft className="h-3.5 w-3.5 text-[var(--fintrack-positive)] shrink-0" />
                              ) : (
                                <ArrowUpRight className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                              )}
                              <p className="font-bold text-sm truncate">{item.title}</p>
                            </div>
                            <p className="text-[11px] text-[var(--fintrack-muted)] truncate">
                              {item.category}
                              {item.isDuplicate ? ' • Already in ledger' : ''}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`font-mono-num font-extrabold text-sm shrink-0 ${
                            isCredit ? 'text-[var(--fintrack-positive)]' : ''
                          }`}
                        >
                          {isCredit ? '+' : '-'}
                          {currency}
                          {Number(item.amount).toLocaleString('en-IN')}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={selectedItems.length === 0 || submitting}
                  onClick={handleConfirmImport}
                  className="w-full fintrack-btn py-3 px-4 bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <PlusCircle className="h-4 w-4" />
                  <span>
                    {submitting
                      ? 'Adding to Ledger...'
                      : `Add ${selectedItems.length} Selected to FinTrack`}
                  </span>
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}