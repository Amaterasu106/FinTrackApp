import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RotateCcw, Trash2, Sparkles } from 'lucide-react';

export default function TrashPage({
  trashItems = [],
  currency = '₹',
  onRestoreTransaction,
  onPermanentDelete
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  return (
    <div className="space-y-4 sm:space-y-5 pb-8">
      <div className="fintrack-card p-5 sm:p-6 flex items-center justify-between gap-3">
        <div>
          <h1 className="font-hand text-3xl sm:text-4xl font-bold leading-none">Trash Bin</h1>
          <p className="text-xs text-[var(--fintrack-muted)] mt-1">
            Deleted ledger entries are held safely here until you restore or erase them
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-rose-500/15 text-rose-600 font-mono-num text-xs font-extrabold shrink-0">
          {trashItems.length} Deleted
        </span>
      </div>

      {trashItems.length === 0 ? (
        <div className="fintrack-card p-10 sm:p-12 text-center space-y-2">
          <Sparkles className="h-8 w-8 mx-auto text-[var(--fintrack-muted)] opacity-60" />
          <p className="font-hand text-3xl font-bold">Trash Basket is Empty</p>
          <p className="text-xs text-[var(--fintrack-muted)]">
            Any entry you delete from the ledger will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          <AnimatePresence mode="popLayout">
            {trashItems.map((item) => {
              const isArmed = confirmDeleteId === item._id;
              return (
                <motion.div
                  layout
                  key={item._id}
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, x: -60 }}
                  className="fintrack-card p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 shrink-0 rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-muted)] flex items-center justify-center">
                      <Trash2 className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-sm sm:text-base line-through decoration-rose-500 decoration-2 truncate">
                        {item.reason}
                      </p>
                      <p className="text-xs text-[var(--fintrack-muted)] truncate">
                        {currency}
                        {Number(item.amount).toLocaleString('en-IN')} • Deleted{' '}
                        {item.deletedAt
                          ? new Date(item.deletedAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short'
                            })
                          : 'recently'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ml-auto">
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.04 }}
                      whileTap={{ scale: 0.94 }}
                      onClick={() => onRestoreTransaction?.(item._id)}
                      className="fintrack-btn px-3.5 py-2 bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Restore</span>
                    </motion.button>

                    {onPermanentDelete && (
                      isArmed ? (
                        <div className="flex items-center gap-1.5">
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            onClick={() => {
                              setConfirmDeleteId(null);
                              onPermanentDelete(item._id);
                            }}
                            className="fintrack-btn px-3 py-2 bg-rose-600 text-white font-extrabold text-xs cursor-pointer"
                          >
                            Erase Forever
                          </motion.button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="fintrack-btn px-2.5 py-2 bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] font-bold text-xs cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.92 }}
                          onClick={() => setConfirmDeleteId(item._id)}
                          aria-label="Delete permanently"
                          className="h-9 w-9 rounded-full bg-rose-500/10 hover:bg-rose-500 text-rose-600 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </motion.button>
                      )
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}