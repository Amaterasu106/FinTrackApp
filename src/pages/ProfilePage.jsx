import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Landmark,
  Plus,
  KeyRound,
  UserCheck,
  LogOut,
  CheckCircle2,
  Eye,
  EyeOff,
  Camera,
  Upload,
  Trash2,
  Calendar,
  Target,
  Wallet,
  RefreshCw,
  AlertTriangle
} from 'lucide-react';
import { SwipeToAction } from '../components/MotionPrimitives';
import { ledgerApi } from '../services/ledgerApi';
import { extractProfileAvailableBalance } from '../utils/balanceHelper';

const AVATAR_PRESETS = [
  '/creator.png',
  'https://api.dicebear.com/9.x/notionists/svg?seed=FinTrack&backgroundColor=b8f226',
  'https://api.dicebear.com/9.x/notionists/svg?seed=Ledger&backgroundColor=e9fdde',
  'https://api.dicebear.com/9.x/notionists/svg?seed=Vault&backgroundColor=ffdfbf'
];

function resolveAvailableBalance(profileObj) {
  if (!profileObj) return 0;
  const direct = extractProfileAvailableBalance(profileObj, null);
  if (direct !== null) return direct;
  if (Array.isArray(profileObj.banks) && profileObj.banks.length > 0) {
    return profileObj.banks.reduce((sum, b) => sum + (Number(b.balance) || 0), 0);
  }
  return 0;
}

function compressImageFile(file, maxSize = 240) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type?.startsWith('image/')) {
      reject(new Error('Please select a valid image file'));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error('Image file must be under 10 MB'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image processing is unavailable in this browser'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function ProfilePage({
  user,
  currency = '₹',
  onUpdateProfile,
  onAddBank,
  onRemoveBank,
  onLogout,
  onDeleteAccount,
  onProfileBalanceChange
}) {
  const fileInputRef = useRef(null);

  const [name, setName] = useState(user?.name || '');
  const [aliasName, setAliasName] = useState(user?.aliasName || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || AVATAR_PRESETS[0]);
  const [availableBalance, setAvailableBalance] = useState(() => resolveAvailableBalance(user));
  const [cycleEndDate, setCycleEndDate] = useState(
    user?.cycleEndDate ? new Date(user.cycleEndDate).toISOString().split('T')[0] : ''
  );
  const [monthlyBudget, setMonthlyBudget] = useState(user?.monthlyBudget ?? 0);
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [profileError, setProfileError] = useState('');
  const [savedBanner, setSavedBanner] = useState(false);
  const [fetchingBalance, setFetchingBalance] = useState(false);

  // Add Bank State
  const [showBankForm, setShowBankForm] = useState(false);
  const [bankName, setBankName] = useState('');
  const [accountMask, setAccountMask] = useState('');
  const [accountType, setAccountType] = useState('Checking');
  const [bankBalance, setBankBalance] = useState('');
  const [bankError, setBankError] = useState('');

  // Account Deletion State
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  const fetchLatestProfileBalance = async (quiet = false) => {
    if (!quiet) setFetchingBalance(true);
    try {
      const res = await ledgerApi.fetchProfile?.();
      const latestUser = res?.user || res || user;
      const bal = resolveAvailableBalance(latestUser);
      setAvailableBalance(bal);
      onProfileBalanceChange?.(bal, latestUser);
    } catch {
      const fallbackBal = resolveAvailableBalance(user);
      setAvailableBalance(fallbackBal);
      onProfileBalanceChange?.(fallbackBal, user);
    } finally {
      if (!quiet) setFetchingBalance(false);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarError('');
    try {
      const compressedDataUrl = await compressImageFile(file);
      setAvatarUrl(compressedDataUrl);
      await onUpdateProfile?.({ avatarUrl: compressedDataUrl });
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 2500);
    } catch (err) {
      setAvatarError(err.message || 'Failed to process image');
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileError('');

    const cleanName = name.trim();
    const cleanAlias = aliasName.trim();
    if (!cleanName || !cleanAlias) {
      setProfileError('Full name and alias cannot be empty.');
      return;
    }
    if (password.length > 0 && password.trim().length < 6) {
      setProfileError('New password must be at least 6 characters.');
      return;
    }

    const numericBalance = Number(availableBalance);
    const nextBalance = Number.isNaN(numericBalance) ? 0 : numericBalance;
    const numericBudget = Number(monthlyBudget);
    const nextBudget = Number.isNaN(numericBudget) || numericBudget < 0 ? 0 : numericBudget;

    try {
      const updatedResponse = await onUpdateProfile?.({
        name: cleanName,
        aliasName: cleanAlias,
        avatarUrl: avatarUrl.trim(),
        availableBalance: nextBalance,
        cycleEndDate: cycleEndDate || undefined,
        monthlyBudget: nextBudget,
        password: password.trim() || undefined
      });

      const savedUser = updatedResponse?.user || updatedResponse || {
        ...user,
        name: cleanName,
        aliasName: cleanAlias,
        avatarUrl: avatarUrl.trim(),
        availableBalance: nextBalance
      };
      const confirmedBalance = resolveAvailableBalance(savedUser);

      setAvailableBalance(confirmedBalance);
      onProfileBalanceChange?.(confirmedBalance, savedUser);
      setPassword('');
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 2500);
    } catch (err) {
      setProfileError(err.message || 'Could not update profile.');
    }
  };

  const handleCreateBank = async (e) => {
    e.preventDefault();
    setBankError('');
    if (!bankName.trim() || !accountMask.trim()) {
      setBankError('Bank name and last 4 digits are required.');
      return;
    }
    try {
      await onAddBank?.({
        bankName: bankName.trim(),
        accountMask: accountMask.trim(),
        accountType,
        balance: Number(bankBalance) || 0,
        accentColor: '#2563EB'
      });
      setBankName('');
      setAccountMask('');
      setBankBalance('');
      setShowBankForm(false);
    } catch (err) {
      setBankError(err?.message || 'Failed to add bank account');
    }
  };

  const handleRemoveBankItem = async (bankId) => {
    setBankError('');
    try {
      await onRemoveBank?.(bankId);
    } catch (err) {
      setBankError(err?.message || 'Failed to remove bank account');
    }
  };

  const handleConfirmDeleteAccount = async (e) => {
    e.preventDefault();
    if (!deletePassword || deletingAccount) return;
    setDeleteError('');
    setDeletingAccount(true);
    try {
      await onDeleteAccount?.(deletePassword);
    } catch (err) {
      setDeleteError(err?.message || 'Could not delete account');
      setDeletingAccount(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Available Balance Banner Fetched From Profile */}
      <div className="fintrack-obsidian-card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="h-12 w-12 rounded-2xl bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] flex items-center justify-center shrink-0">
            <Wallet className="h-6 w-6 stroke-[2.3]" />
          </div>
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--fintrack-lime)] block">
              Profile Available Balance
            </span>
            <p className="font-mono-num text-2xl sm:text-3xl font-extrabold leading-tight">
              {currency}
              {Number(availableBalance || 0).toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fetchLatestProfileBalance(false)}
          disabled={fetchingBalance}
          className="fintrack-btn px-3.5 py-2 bg-white/10 hover:bg-white/20 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[var(--fintrack-lime)] ${fetchingBalance ? 'animate-spin' : ''}`} />
          <span>{fetchingBalance ? 'Syncing...' : 'Refresh Balance'}</span>
        </button>
      </div>

      {/* Profile Identity + Photo Updater Card */}
      <form onSubmit={handleSaveProfile} className="fintrack-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row items-center gap-5">
          <div className="relative shrink-0">
            <img
              src={avatarUrl || AVATAR_PRESETS[0]}
              alt={name || 'Profile avatar'}
              className="h-28 w-28 rounded-3xl object-cover object-top bg-[var(--fintrack-canvas)] border-2 border-[var(--fintrack-border)]"
            />
            <button
              type="button"
              onClick={() => setShowAvatarPicker((prev) => !prev)}
              aria-label="Change profile picture"
              className="absolute -bottom-2 -right-2 h-10 w-10 rounded-full bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] flex items-center justify-center shadow-md fintrack-btn cursor-pointer"
            >
              <Camera className="h-4 w-4 stroke-[2.5]" />
            </button>
          </div>

          <div className="text-center sm:text-left space-y-1">
            <h1 className="font-hand text-4xl font-bold leading-tight">{name}</h1>
            <p className="font-sketch text-xl text-[var(--fintrack-muted)]">{aliasName}</p>
            <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="fintrack-btn px-3.5 py-1.5 bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Photo</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAvatarPicker((prev) => !prev)}
                className="fintrack-btn px-3.5 py-1.5 bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] text-xs font-bold cursor-pointer"
              >
                {showAvatarPicker ? 'Hide Avatar Options' : 'Presets & URL'}
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarUpload}
              className="hidden"
            />
          </div>
        </div>

        {/* Profile Picture Presets + Image URL */}
        <AnimatePresence>
          {showAvatarPicker && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden p-4 rounded-2xl bg-[var(--fintrack-canvas)] space-y-3"
            >
              <p className="text-xs font-bold uppercase text-[var(--fintrack-muted)]">
                Choose Preset Avatar or Paste Image URL
              </p>
              <div className="flex items-center gap-3">
                {AVATAR_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAvatarUrl(preset)}
                    className={`h-12 w-12 rounded-2xl overflow-hidden cursor-pointer transition ${
                      avatarUrl === preset
                        ? 'ring-2 ring-[var(--fintrack-ink)] scale-105'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={preset} alt="Avatar preset" className="h-full w-full object-cover object-top" />
                  </button>
                ))}
              </div>
              <input
                type="url"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://example.com/your-photo.jpg"
                className="w-full px-3.5 py-2 rounded-xl bg-[var(--fintrack-card)] text-[var(--fintrack-ink)] text-xs font-medium focus:outline-none"
              />
              {avatarError && <p className="text-xs font-bold text-rose-600">{avatarError}</p>}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Editable Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase mb-1">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] text-sm font-semibold focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase mb-1">Alias Name</label>
            <input
              type="text"
              value={aliasName}
              onChange={(e) => setAliasName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] text-sm font-semibold focus:outline-none"
            />
          </div>

          <div>
            <label className="flex items-center gap-1 text-xs font-bold uppercase mb-1">
              <Wallet className="h-3.5 w-3.5" />
              <span>Available Balance ({currency})</span>
            </label>
            <input
              type="number"
              step="0.01"
              value={availableBalance}
              onChange={(e) => setAvailableBalance(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] text-sm font-mono-num focus:outline-none"
            />
          </div>

          <div>
            <label className="flex items-center gap-1 text-xs font-bold uppercase mb-1">
              <Target className="h-3.5 w-3.5" />
              <span>Cycle Spend Cap ({currency})</span>
            </label>
            <input
              type="number"
              min="0"
              value={monthlyBudget}
              onChange={(e) => setMonthlyBudget(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] text-sm font-mono-num focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="flex items-center gap-1 text-xs font-bold uppercase mb-1">
              <Calendar className="h-3.5 w-3.5" />
              <span>Cycle End Date</span>
            </label>
            <input
              type="date"
              value={cycleEndDate}
              onChange={(e) => setCycleEndDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] text-sm font-mono-num focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase mb-1">
              New Password <span className="opacity-60 font-normal">(optional, min 6 chars)</span>
            </label>
            <div className="relative">
              <KeyRound className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--fintrack-muted)]" />
              <input
                type={showPwd ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter new password to change..."
                className="w-full pl-10 pr-10 py-2.5 rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] text-sm font-medium focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPwd((p) => !p)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--fintrack-muted)] cursor-pointer"
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>

        {profileError && (
          <p className="text-xs font-bold text-rose-600">{profileError}</p>
        )}

        <div className="flex items-center justify-between pt-1">
          {savedBanner ? (
            <span className="text-[var(--fintrack-positive)] font-bold text-sm flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" /> Saved to FinTrack!
            </span>
          ) : (
            <span />
          )}
          <button
            type="submit"
            className="fintrack-btn px-5 py-2.5 bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] font-extrabold text-xs flex items-center gap-2 cursor-pointer"
          >
            <UserCheck className="h-4 w-4" />
            <span>Save Profile</span>
          </button>
        </div>
      </form>

      {/* Linked Banks + Add / Remove */}
      <div className="fintrack-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-hand text-3xl font-bold leading-none">Linked Banks</h2>
            <p className="text-xs text-[var(--fintrack-muted)] mt-1">
              Accounts associated with your ledger
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowBankForm((p) => !p)}
            className="fintrack-btn px-3.5 py-2 bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add a Bank</span>
          </button>
        </div>

        <AnimatePresence>
          {showBankForm && (
            <motion.form
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              onSubmit={handleCreateBank}
              className="overflow-hidden p-4 rounded-2xl bg-[var(--fintrack-canvas)] space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Bank Name (e.g., SBI, HDFC)"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[var(--fintrack-card)] text-[var(--fintrack-ink)] text-sm font-medium focus:outline-none"
                />
                <input
                  type="text"
                  required
                  maxLength={4}
                  placeholder="Last 4 digits (e.g., 9042)"
                  value={accountMask}
                  onChange={(e) => setAccountMask(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[var(--fintrack-card)] text-[var(--fintrack-ink)] text-sm font-mono-num focus:outline-none"
                />
                <select
                  value={accountType}
                  onChange={(e) => setAccountType(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[var(--fintrack-card)] text-[var(--fintrack-ink)] text-sm font-medium focus:outline-none"
                >
                  <option value="Checking">Checking Account</option>
                  <option value="Savings">Savings Account</option>
                  <option value="UPI / Wallet">UPI / Wallet</option>
                  <option value="Credit">Credit Card</option>
                </select>
                <input
                  type="number"
                  placeholder="Balance"
                  value={bankBalance}
                  onChange={(e) => setBankBalance(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[var(--fintrack-card)] text-[var(--fintrack-ink)] text-sm font-mono-num focus:outline-none"
                />
              </div>
              {bankError && <p className="text-xs font-bold text-rose-500">{bankError}</p>}
              <button
                type="submit"
                className="fintrack-btn px-4 py-2 bg-[var(--fintrack-obsidian)] text-[var(--fintrack-obsidian-ink)] text-xs font-bold cursor-pointer"
              >
                Link Bank Account
              </button>
            </motion.form>
          )}
        </AnimatePresence>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(user?.banks || []).map((bank) => (
            <div
              key={bank._id}
              className="p-4 rounded-2xl bg-[var(--fintrack-canvas)] flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-10 w-10 rounded-xl bg-[var(--fintrack-card)] flex items-center justify-center shrink-0">
                  <Landmark className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-sm truncate">{bank.bankName}</p>
                  <p className="font-mono-num text-xs text-[var(--fintrack-muted)] truncate">
                    {bank.accountMask} • {bank.accountType}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono-num font-bold text-sm">
                  {currency}
                  {Number(bank.balance).toLocaleString('en-IN')}
                </span>
                {onRemoveBank && (
                  <button
                    type="button"
                    onClick={() => handleRemoveBankItem(bank._id)}
                    aria-label={`Remove ${bank.bankName}`}
                    className="h-8 w-8 rounded-full hover:bg-rose-500/15 text-rose-500 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Swipe to Logout */}
      <SwipeToAction
        label="Swipe to logout of FinTrack"
        completedLabel="Signing Out..."
        accentColor="#DC2626"
        icon={LogOut}
        onConfirm={onLogout}
      />

      {/* Self-Service Account & Data Deletion */}
      {onDeleteAccount && (
        <div className="fintrack-card p-5 sm:p-6 space-y-3 border border-rose-500/25">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-bold text-sm">Delete Account &amp; Data</h2>
                <p className="text-xs text-[var(--fintrack-muted)] mt-0.5">
                  Permanently erase your profile, linked banks, and all ledger entries.
                </p>
              </div>
            </div>

            {!showDeleteConfirm && (
              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm(true);
                  setDeleteError('');
                  setDeletePassword('');
                }}
                className="fintrack-btn px-3.5 py-2 bg-rose-500/15 hover:bg-rose-500 hover:text-white text-rose-500 text-xs font-extrabold cursor-pointer shrink-0 transition-colors"
              >
                Delete Account
              </button>
            )}
          </div>

          {showDeleteConfirm && (
            <form onSubmit={handleConfirmDeleteAccount} className="space-y-3 pt-2 border-t border-[var(--fintrack-border)]">
              <p className="text-xs font-semibold text-rose-500">
                This action is permanent and cannot be undone. Enter your password to confirm:
              </p>
              <input
                type="password"
                required
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="Enter current password"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] text-sm font-medium focus:outline-none"
              />
              {deleteError && <p className="text-xs font-bold text-rose-500">{deleteError}</p>}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => {
                    setShowDeleteConfirm(false);
                    setDeletePassword('');
                    setDeleteError('');
                  }}
                  className="fintrack-btn px-4 py-2 bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deletingAccount || !deletePassword}
                  className="fintrack-btn px-4 py-2 bg-rose-600 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {deletingAccount ? 'Deleting...' : 'Permanently Delete'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}