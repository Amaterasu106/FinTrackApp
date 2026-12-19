import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CalendarClock,
  ArrowUpRight,
  ArrowDownLeft,
  ChevronRight,
  Sparkles,
  Wallet,
  TrendingDown
} from 'lucide-react';
import { NumberTicker } from '../components/MotionPrimitives';
import NewsBanner from '../components/NewsBanner';
import { extractProfileAvailableBalance } from '../utils/balanceHelper';

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      duration: 0.14
    }
  }
};

const cardVariants = {
  hidden: { opacity: 0, y: 8 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
  }
};

function getProfileAvailableBalance(userObj) {
  if (!userObj) return null;
  const extracted = extractProfileAvailableBalance(userObj, null);
  if (extracted !== null) return extracted;
  if (Array.isArray(userObj.banks) && userObj.banks.length > 0) {
    return userObj.banks.reduce((sum, b) => sum + (Number(b.balance) || 0), 0);
  }
  return null;
}

export default function HomePage({
  user,
  summary,
  profileBalance,
  transactions = [],
  currency = '₹',
  newsBanners = [],
  onNavigate
}) {
  const [mountNow] = useState(() => Date.now());
  const lastFive = transactions.slice(0, 5);

  const activeAvailableBalance = useMemo(() => {
    if (typeof profileBalance === 'number' && !Number.isNaN(profileBalance)) {
      return profileBalance;
    }
    const fromUser = getProfileAvailableBalance(user);
    if (typeof fromUser === 'number' && !Number.isNaN(fromUser)) {
      return fromUser;
    }
    return Number(summary?.availableBalance) || 0;
  }, [user, profileBalance, summary?.availableBalance]);

  const totalSpend = Number(summary?.totalSpend) || 0;
  const totalIncome = Number(summary?.totalIncome) || 0;

  const formattedCycleDate = user?.cycleEndDate
    ? new Date(user.cycleEndDate).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      })
    : 'Not set';

  const daysLeft = user?.cycleEndDate
    ? Math.max(
        0,
        Math.ceil((new Date(user.cycleEndDate).getTime() - mountNow) / (1000 * 60 * 60 * 24))
      )
    : 0;

  const budgetCap = Number(user?.monthlyBudget) || 0;
  const spendPct =
    budgetCap > 0 ? Math.min(100, Math.round((totalSpend / budgetCap) * 100)) : 0;

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="space-y-4 sm:space-y-5"
    >
      {/* LIVE NEWS / UPDATE TICKER */}
      <NewsBanner items={newsBanners} onNavigate={onNavigate} />

      {/* TOP PROFILE & CYCLE HEADER */}
      <motion.header
        variants={cardVariants}
        className="fintrack-card px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <motion.button
            type="button"
            whileHover={{ scale: 1.06, rotate: -2 }}
            whileTap={{ scale: 0.94 }}
            onClick={() => onNavigate('profile')}
            aria-label="Open profile"
            className="rounded-full overflow-hidden shrink-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--fintrack-ink)]"
          >
            <img
              src={user?.avatarUrl || '/creator.png'}
              alt={user?.name || 'Profile'}
              className="h-11 w-11 sm:h-12 sm:w-12 rounded-full object-cover object-top bg-[var(--fintrack-canvas)]"
            />
          </motion.button>

          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--fintrack-muted)]">
              FinTrack • {daysLeft}d left
            </p>
            <h1 className="font-hand text-2xl sm:text-3xl font-bold leading-tight truncate">
              {user?.name || 'FinTrack User'}
            </h1>
          </div>
        </div>

        <motion.div
          whileHover={{ scale: 1.03 }}
          className="px-3 py-1.5 rounded-full bg-[var(--fintrack-canvas)] text-xs font-bold flex items-center gap-1.5 shrink-0"
        >
          <CalendarClock className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Cycle ends</span>
          <span className="font-mono-num">{formattedCycleDate}</span>
        </motion.div>
      </motion.header>

      {/* BALANCE & SPEND CARDS */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <motion.div
          variants={cardVariants}
          whileHover={{ y: -3 }}
          transition={{ type: 'spring', stiffness: 400, damping: 25 }}
          className="md:col-span-7 fintrack-obsidian-card p-5 sm:p-6 flex flex-col justify-between min-h-[190px]"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider opacity-75 flex items-center gap-2">
              <Wallet className="h-4 w-4 text-[var(--fintrack-lime)]" />
              Available Balance
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-white/10 font-sketch text-sm text-[var(--fintrack-lime)]">
              {spendPct}% budget used
            </span>
          </div>

          <div className="my-4">
            <NumberTicker
              value={activeAvailableBalance}
              prefix={currency}
              className="text-4xl sm:text-5xl font-bold"
            />
          </div>

          <div className="space-y-2.5">
            <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${spendPct}%` }}
                transition={{ duration: 0.7, ease: 'easeOut' }}
                className="h-full rounded-full bg-[var(--fintrack-lime)]"
              />
            </div>

            <div className="flex items-center justify-between text-[11px] opacity-80">
              <span>
                Inflow: {currency}
                {totalIncome.toLocaleString('en-IN')}
              </span>
              <div className="flex items-center gap-3">
                <motion.button
                  type="button"
                  whileHover={{ x: 2 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => onNavigate('profile')}
                  className="opacity-80 hover:opacity-100 underline cursor-pointer"
                >
                  Profile balance
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ x: 2 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => onNavigate('add')}
                  className="text-[var(--fintrack-lime)] font-bold hover:underline cursor-pointer"
                >
                  + Add entry
                </motion.button>
              </div>
            </div>
          </div>
        </motion.div>

        <motion.div
          variants={cardVariants}
          whileHover={{ y: -3 }}
          transition={{ type: 'spring', stiffness: 400, damping: 25 }}
          className="md:col-span-5 fintrack-lime-card p-5 sm:p-6 flex flex-col justify-between min-h-[190px]"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider opacity-80 flex items-center gap-1.5">
              <TrendingDown className="h-4 w-4" />
              Cycle Spend
            </span>
            <Sparkles className="h-4 w-4" />
          </div>

          <div className="my-4">
            <NumberTicker
              value={totalSpend}
              prefix={currency}
              className="text-4xl sm:text-5xl font-extrabold"
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-black/15">
            <span className="font-sketch text-lg">
              Cap: {currency}
              {budgetCap.toLocaleString('en-IN')}
            </span>
            <motion.button
              type="button"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => onNavigate('transactions')}
              className="fintrack-btn px-3.5 py-1.5 bg-[var(--fintrack-obsidian)] text-[var(--fintrack-obsidian-ink)] text-xs font-bold cursor-pointer"
            >
              Ledger
            </motion.button>
          </div>
        </motion.div>
      </section>

      {/* LAST 5 TRANSACTIONS */}
      <motion.section variants={cardVariants} className="fintrack-card p-4 sm:p-6">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-hand text-3xl font-bold leading-none">Last 5 Transactions</h2>
            <p className="text-xs text-[var(--fintrack-muted)] mt-1">Recent handwritten entries</p>
          </div>

          <motion.button
            type="button"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.94 }}
            onClick={() => onNavigate('transactions')}
            className="fintrack-btn px-3.5 py-1.5 bg-[var(--fintrack-canvas)] hover:opacity-85 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <span>All</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </motion.button>
        </div>

        {lastFive.length === 0 ? (
          <div className="py-8 text-center font-sketch text-xl text-[var(--fintrack-muted)]">
            No transactions yet. Tap + below to log one.
          </div>
        ) : (
          <div className="divide-y divide-[var(--fintrack-border)]">
            {lastFive.map((tx) => {
              const isIncome = tx.type === 'income';
              return (
                <div
                  key={tx._id}
                  className="py-3 flex items-center justify-between gap-3"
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
                      <p className="font-bold text-sm truncate">{tx.reason}</p>
                      <p className="text-xs text-[var(--fintrack-muted)] truncate">
                        {tx.note || 'Personal note'} •{' '}
                        {new Date(tx.date).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short'
                        })}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`font-mono-num font-bold text-sm sm:text-base shrink-0 ${
                      isIncome ? 'text-[var(--fintrack-positive)]' : ''
                    }`}
                  >
                    {isIncome ? '+' : '-'}
                    {currency}
                    {Number(tx.amount).toLocaleString('en-IN')}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </motion.section>
    </motion.div>
  );
}