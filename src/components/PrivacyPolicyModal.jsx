import React from 'react';
import { ShieldCheck, X, Lock, Smartphone, Trash2, Database } from 'lucide-react';

export default function PrivacyPolicyModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-policy-title"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-5"
    >
      <div className="w-full max-w-lg fintrack-card p-5 sm:p-6 max-h-[86vh] overflow-y-auto space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-[var(--fintrack-obsidian)] text-[var(--fintrack-lime)] flex items-center justify-center shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 id="privacy-policy-title" className="font-hand text-3xl font-bold leading-none">
                Privacy &amp; Data Policy
              </h2>
              <p className="text-xs text-[var(--fintrack-muted)] mt-1">
                How FinTrack handles your account and financial entries
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy policy"
            className="h-9 w-9 rounded-full bg-[var(--fintrack-canvas)] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs leading-relaxed text-[var(--fintrack-ink)]">
          <div className="p-3.5 rounded-2xl bg-[var(--fintrack-canvas)] space-y-1">
            <p className="font-extrabold flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5" />
              <span>1. Data We Collect &amp; Why</span>
            </p>
            <p className="text-[var(--fintrack-muted)]">
              FinTrack stores your display name, account alias, hashed password, and the
              transactions, budgets, bank labels, and preferences you enter so your ledger stays
              synced across sessions. We do not sell your data or include third-party advertising
              SDKs.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--fintrack-canvas)] space-y-1">
            <p className="font-extrabold flex items-center gap-1.5">
              <Smartphone className="h-3.5 w-3.5" />
              <span>2. SMS &amp; Notification Permissions</span>
            </p>
            <p className="text-[var(--fintrack-muted)]">
              FinTrack does not access your device SMS inbox or request READ_SMS permissions. On
              Android, if you optionally grant Notification Access, FinTrack only parses incoming
              bank and UPI payment notifications on-device (non-financial notifications are ignored)
              or alert text you manually paste.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--fintrack-canvas)] space-y-1">
            <p className="font-extrabold flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5" />
              <span>3. Security &amp; Encryption</span>
            </p>
            <p className="text-[var(--fintrack-muted)]">
              All API traffic is transmitted over HTTPS. Passwords are salted and hashed on the
              server, and you can enable an optional 4-digit App Lock PIN in Settings.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--fintrack-canvas)] space-y-1">
            <p className="font-extrabold flex items-center gap-1.5">
              <Trash2 className="h-3.5 w-3.5 text-rose-500" />
              <span>4. Account &amp; Data Deletion</span>
            </p>
            <p className="text-[var(--fintrack-muted)]">
              You can permanently delete your FinTrack account and all associated transactions,
              banks, and messages at any time from <strong>Profile → Delete Account</strong>.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full fintrack-btn py-2.5 bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] text-xs font-extrabold cursor-pointer"
        >
          Got It
        </button>
      </div>
    </div>
  );
}
