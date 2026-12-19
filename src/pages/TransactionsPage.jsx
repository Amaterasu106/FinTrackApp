import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Search,
  SlidersHorizontal,
  Trash2,
  ArrowUpRight,
  ArrowDownLeft,
  X,
  Smartphone
} from 'lucide-react';

export default function TransactionsPage({
  transactions = [],
  currency = '₹',
  onDeleteTransaction,
  onOpenSmsSync
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(true);
  const [typeFilter, setTypeFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [reasonFilter, setReasonFilter] = useState('All');

  const reasons = useMemo(() => {
    const unique = Array.from(
      new Set(transactions.map((t) => t.reason || t.title).filter(Boolean))
    );
    return ['All', ...unique];
  }, [transactions]);

  const activeReasonFilter = reasons.includes(reasonFilter) ? reasonFilter : 'All';

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      const txReason = tx.reason || tx.title || '';
      const txSource = tx.source === 'sms' ? 'sms' : 'manual';

      const matchesType = typeFilter === 'all' || tx.type === typeFilter;
      const matchesSource = sourceFilter === 'all' || txSource === sourceFilter;
      const matchesReason = activeReasonFilter === 'All' || txReason === activeReasonFilter;

      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        txReason.toLowerCase().includes(q) ||
        (tx.category && tx.category.toLowerCase().includes(q)) ||
        (tx.note && tx.note.toLowerCase().includes(q)) ||
        (tx.smsRef && tx.smsRef.toLowerCase().includes(q)) ||
        String(tx.amount).includes(q);

      return matchesType && matchesSource && matchesReason && matchesQuery;
    });
  }, [transactions, typeFilter, sourceFilter, activeReasonFilter, searchQuery]);

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="fintrack-card p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="font-hand text-4xl font-bold leading-none">Full Ledger</h1>
            <p className="text-xs text-[var(--fintrack-muted)] mt-1">
              Showing {filteredTransactions.length} of {transactions.length} entries
            </p>
          </div>

          <div className="flex items-center gap-2">
            {onOpenSmsSync && (
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                onClick={onOpenSmsSync}
                className="fintrack-btn px-3.5 py-2 bg-[var(--fintrack-obsidian)] text-[var(--fintrack-obsidian-ink)] flex items-center gap-1.5 text-xs font-extrabold cursor-pointer"
              >
                <Smartphone className="h-3.5 w-3.5 text-[var(--fintrack-lime)]" />
                <span>Sync SMS</span>
              </motion.button>
            )}

            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              className="fintrack-btn px-3.5 py-2 bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] flex items-center gap-1.5 text-xs font-extrabold cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Filter</span>
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="space-y-3 pt-1">
              <div className="relative">
                <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--fintrack-muted)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by reason, category, note, UTR, or amount..."
                  className="w-full pl-10 pr-9 py-2.5 rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] text-sm font-medium focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--fintrack-muted)] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {['all', 'expense', 'income'].map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setTypeFilter(type)}
                    className={`fintrack-btn px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider cursor-pointer ${
                      typeFilter === type
                        ? 'bg-[var(--fintrack-obsidian)] text-[var(--fintrack-obsidian-ink)]'
                        : 'bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)]'
                    }`}
                  >
                    {type}
                  </button>
                ))}

                <div className="h-4 w-px bg-[var(--fintrack-border)] mx-0.5 hidden sm:block" />

                {[
                  { key: 'all', label: 'All Sources' },
                  { key: 'manual', label: 'Manual' },
                  { key: 'sms', label: 'SMS Auto' }
                ].map((src) => (
                  <button
                    key={src.key}
                    type="button"
                    onClick={() => setSourceFilter(src.key)}
                    className={`fintrack-btn px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      sourceFilter === src.key
                        ? 'bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)]'
                        : 'bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)]'
                    }`}
                  >
                    {src.label}
                  </button>
                ))}

                <select
                  value={activeReasonFilter}
                  onChange={(e) => setReasonFilter(e.target.value)}
                  className="ml-auto px-3 py-1.5 text-xs font-bold rounded-full bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] focus:outline-none cursor-pointer"
                >
                  {reasons.map((r) => (
                    <option key={r} value={r}>
                      Reason: {r}
                    </option>
                  ))}
                </select>
              </div>
          </div>
        )}
      </div>

      <div className="space-y-2.5">
        {filteredTransactions.length === 0 ? (
          <div className="fintrack-card p-10 text-center font-sketch text-2xl text-[var(--fintrack-muted)]">
            No matching entries found.
          </div>
        ) : (
          filteredTransactions.map((tx) => {
            const isIncome = tx.type === 'income';
            const isSms = tx.source === 'sms';
            const label = tx.reason || tx.title || 'Transaction';

            return (
              <div
                key={tx._id}
                className="fintrack-card p-4 flex items-center justify-between gap-3"
              >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`h-10 w-10 rounded-2xl flex items-center justify-center shrink-0 ${
                        isIncome
                          ? 'bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)]'
                          : 'bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)]'
                      }`}
                    >
                      {isIncome ? (
                        <ArrowDownLeft className="h-4 w-4 stroke-[2.5]" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4 stroke-[2.5]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="font-bold text-sm truncate">{label}</h3>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[var(--fintrack-canvas)] text-[var(--fintrack-muted)]">
                          {tx.type}
                        </span>
                        {isSms && (
                          <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] inline-flex items-center gap-1">
                            <Smartphone className="h-2.5 w-2.5" />
                            SMS
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--fintrack-muted)] truncate mt-0.5">
                        {tx.note || tx.category || 'No extra note'} •{' '}
                        {new Date(tx.date).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className={`font-mono-num font-bold text-sm sm:text-base ${
                        isIncome ? 'text-[var(--fintrack-positive)]' : ''
                      }`}
                    >
                      {isIncome ? '+' : '-'}
                      {currency}
                      {Number(tx.amount).toLocaleString('en-IN')}
                    </span>

                    <button
                      type="button"
                      onClick={() => onDeleteTransaction?.(tx._id)}
                      aria-label="Move entry to Trash"
                      className="h-9 w-9 rounded-full bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white flex items-center justify-center transition-colors cursor-pointer active:scale-90"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })
        )}
      </div>
    </div>
  );
}