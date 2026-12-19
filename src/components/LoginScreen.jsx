import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck, KeyRound, UserPlus, LogIn, Eye, EyeOff } from 'lucide-react';
import PrivacyPolicyModal from './PrivacyPolicyModal';

export default function LoginScreen({ onLoginSuccess }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [aliasName, setAliasName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await onLoginSuccess({
        mode,
        name: name.trim(),
        aliasName: aliasName.trim(),
        password
      });
    } catch (err) {
      setErrorMsg(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="fintrack-card w-full max-w-md p-6 sm:p-8 space-y-6"
      >
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-[var(--fintrack-obsidian)] text-[var(--fintrack-lime)] flex items-center justify-center shrink-0">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--fintrack-muted)]">
              Protected Vault
            </span>
            <h1 className="font-hand text-3xl sm:text-4xl font-bold leading-none">
              FinTrack Sign In
            </h1>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-[var(--fintrack-canvas)]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg('');
            }}
            className={`fintrack-btn py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === 'login'
                ? 'bg-[var(--fintrack-obsidian)] text-[var(--fintrack-obsidian-ink)]'
                : 'text-[var(--fintrack-muted)]'
            }`}
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>Sign In</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg('');
            }}
            className={`fintrack-btn py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === 'register'
                ? 'bg-[var(--fintrack-obsidian)] text-[var(--fintrack-obsidian-ink)]'
                : 'text-[var(--fintrack-muted)]'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>New Account</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-bold uppercase mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Alex"
                className="w-full px-4 py-2.5 rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] text-sm font-semibold focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase mb-1">Alias / Handle</label>
            <input
              type="text"
              required
              autoFocus
              value={aliasName}
              onChange={(e) => setAliasName(e.target.value)}
              placeholder="e.g., @alex.ink"
              className="w-full px-4 py-2.5 rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] text-sm font-semibold focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase mb-1">Password</label>
            <div className="relative">
              <KeyRound className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--fintrack-muted)]" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full pl-10 pr-10 py-2.5 rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] text-sm font-semibold focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--fintrack-muted)] cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {errorMsg && <p className="text-xs font-bold text-rose-600 px-1">{errorMsg}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full fintrack-btn py-3 bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] font-extrabold text-sm cursor-pointer disabled:opacity-60"
          >
            {submitting
              ? mode === 'login'
                ? 'Signing in...'
                : 'Creating account...'
              : mode === 'login'
              ? 'Unlock FinTrack Account'
              : 'Create Secured Ledger'}
          </button>
        </form>

        <div className="pt-1 text-center">
          <button
            type="button"
            onClick={() => setPrivacyOpen(true)}
            className="text-xs font-bold text-[var(--fintrack-muted)] hover:text-[var(--fintrack-ink)] underline cursor-pointer"
          >
            Privacy &amp; Data Policy
          </button>
        </div>
      </motion.div>

      <PrivacyPolicyModal isOpen={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </div>
  );
}