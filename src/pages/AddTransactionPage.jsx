import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Delete,
  Utensils,
  Fuel,
  Home,
  ShoppingBag,
  Briefcase,
  Sparkles,
  HeartPulse,
  Gift
} from 'lucide-react';
import { SwipeToAction } from '../components/MotionPrimitives';

const REASONS = [
  { label: 'Food & Coffee', icon: Utensils },
  { label: 'Fuel & Transit', icon: Fuel },
  { label: 'Rent & Bills', icon: Home },
  { label: 'Groceries', icon: ShoppingBag },
  { label: 'Freelance Sprint', icon: Briefcase },
  { label: 'Health & Care', icon: HeartPulse },
  { label: 'Gifts & Bonus', icon: Gift },
  { label: 'Subscriptions', icon: Sparkles }
];

const NUMPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'BACK'];

export default function AddTransactionPage({ currency, onAddTransaction }) {
  const [amountStr, setAmountStr] = useState('0');
  const [transactionType, setTransactionType] = useState('expense');
  const [selectedReason, setSelectedReason] = useState('Food & Coffee');
  const [note, setNote] = useState('');
  const [submitError, setSubmitError] = useState('');

  const handleKeyPress = (key) => {
    setSubmitError('');
    if (key === 'BACK') {
      setAmountStr((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
      return;
    }
    if (key === '.') {
      if (amountStr.includes('.')) return;
      setAmountStr((prev) => prev + '.');
      return;
    }
    setAmountStr((prev) => {
      if (prev === '0') return key;
      if (prev.includes('.') && prev.split('.')[1].length >= 2) return prev;
      if (prev.length >= 9) return prev;
      return prev + key;
    });
  };

  const numericAmount = parseFloat(amountStr) || 0;

  const handleConfirm = async () => {
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) return;
    setSubmitError('');
    try {
      await onAddTransaction({
        amount: numericAmount,
        type: transactionType,
        reason: selectedReason,
        note: note.trim()
      });
      setAmountStr('0');
      setNote('');
    } catch (err) {
      setSubmitError(err?.message || 'Could not save transaction. Please try again.');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="fintrack-card p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-hand text-3xl sm:text-4xl font-bold leading-none">
            Add Transaction
          </h1>

          <div className="inline-flex p-1 rounded-full bg-[var(--fintrack-canvas)]">
            <button
              type="button"
              onClick={() => setTransactionType('expense')}
              className={`fintrack-btn px-4 py-1.5 text-xs font-bold uppercase cursor-pointer ${
                transactionType === 'expense'
                  ? 'bg-[var(--fintrack-obsidian)] text-[var(--fintrack-obsidian-ink)]'
                  : 'text-[var(--fintrack-muted)]'
              }`}
            >
              Expense (-)
            </button>
            <button
              type="button"
              onClick={() => setTransactionType('income')}
              className={`fintrack-btn px-4 py-1.5 text-xs font-bold uppercase cursor-pointer ${
                transactionType === 'income'
                  ? 'bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)]'
                  : 'text-[var(--fintrack-muted)]'
              }`}
            >
              Income (+)
            </button>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[var(--fintrack-canvas)] flex items-baseline justify-between gap-2">
          <span className="font-sketch text-xl text-[var(--fintrack-muted)]">Amount</span>
          <div className="font-mono-num text-3xl sm:text-5xl font-extrabold tracking-tight">
            {transactionType === 'income' ? '+' : '-'}
            {currency}
            {amountStr}
          </div>
        </div>

        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Add a handwritten memo (optional)..."
          className="w-full px-4 py-2.5 rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] font-sketch text-lg focus:outline-none"
        />
      </div>

      <div className="fintrack-card p-4 sm:p-6">
        <label className="block font-sketch text-xl mb-3">Select Reason</label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {REASONS.map(({ label, icon: Icon }) => {
            const active = selectedReason === label;
            return (
              <motion.button
                key={label}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => setSelectedReason(label)}
                className={`p-2.5 rounded-2xl flex items-center gap-2 text-left text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)]'
                    : 'bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] opacity-85 hover:opacity-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{label}</span>
              </motion.button>
            );
          })}
        </div>
      </div>

      <div className="fintrack-card p-4">
        <div className="grid grid-cols-3 gap-2.5">
          {NUMPAD_KEYS.map((key) => (
            <motion.button
              key={key}
              type="button"
              whileTap={{ scale: 0.91 }}
              onClick={() => handleKeyPress(key)}
              className="h-14 rounded-2xl bg-[var(--fintrack-canvas)] hover:opacity-80 flex items-center justify-center font-mono-num text-2xl font-bold select-none cursor-pointer"
            >
              {key === 'BACK' ? <Delete className="h-6 w-6 text-rose-600" /> : key}
            </motion.button>
          ))}
        </div>
      </div>

      {submitError && (
        <p className="text-xs font-bold text-rose-500 px-1">{submitError}</p>
      )}

      <SwipeToAction
        label={
          numericAmount > 0
            ? `Swipe to save ${currency}${numericAmount.toLocaleString('en-IN')}`
            : 'Enter amount above first'
        }
        completedLabel="Saved!"
        disabled={numericAmount <= 0}
        onConfirm={handleConfirm}
      />
    </div>
  );
}