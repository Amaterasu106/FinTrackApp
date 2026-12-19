import React, { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Megaphone, ChevronRight, X } from 'lucide-react';

const VALID_PAGES = new Set(['home', 'transactions', 'add', 'profile', 'settings', 'trash', 'creator']);

export default function NewsBanner({ items = [], onNavigate }) {
  const [index, setIndex] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (items.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [items.length]);

  if (dismissed || items.length === 0) return null;

  const current = items[index % items.length];
  const targetPage = (current?.actionPage || '').trim().toLowerCase();
  const hasAction = VALID_PAGES.has(targetPage) && typeof onNavigate === 'function';

  const handleActionClick = (e) => {
    e.stopPropagation();
    if (!hasAction) return;
    onNavigate(targetPage);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
      className="fintrack-obsidian-card px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-2.5 border border-white/10"
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <span className="h-7 w-7 rounded-full bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] flex items-center justify-center shrink-0">
          <Megaphone className="h-3.5 w-3.5 stroke-[2.5]" />
        </span>

        <span className="px-2 py-0.5 rounded-full bg-white/10 text-[var(--fintrack-lime)] text-[10px] font-extrabold uppercase tracking-wider shrink-0">
          {current.badge || 'NEWS'}
        </span>

        <div className="min-w-0 flex-1 overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.p
              key={current._id || index}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="text-xs sm:text-sm font-medium truncate"
            >
              {current.message}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {items.length > 1 && (
          <div className="hidden sm:flex items-center gap-1 mr-1">
            {items.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setIndex(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === index % items.length
                    ? 'w-4 bg-[var(--fintrack-lime)]'
                    : 'w-1.5 bg-white/30'
                }`}
              />
            ))}
          </div>
        )}

        {hasAction && (
          <button
            type="button"
            onClick={handleActionClick}
            className="fintrack-btn px-2.5 py-1 bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] text-[11px] font-extrabold inline-flex items-center gap-0.5 cursor-pointer"
          >
            <span>{current.actionLabel || 'Open'}</span>
            <ChevronRight className="h-3 w-3" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss announcement"
          className="h-7 w-7 rounded-full hover:bg-white/10 text-white/60 hover:text-white flex items-center justify-center transition cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </motion.div>
  );
}