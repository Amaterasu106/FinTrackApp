import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Coffee,
  Sparkles,
  Shield,
  Send,
  Inbox,
  KeyRound,
  Trash2,
  CheckCheck,
  Reply,
  ExternalLink,
  Code2,
  Terminal,
  Layers,
  Cpu
} from 'lucide-react';
import { ledgerApi } from '../services/ledgerApi';

const BUY_ME_A_COFFEE_URL = 'https://buymeacoffee.com/amaterasu_106';
const CREATOR_IMAGE_SRC = '/creator.png';

const COFFEE_TIERS = [
  { coffees: 1, label: 'Single Espresso', tag: 'Quick Boost' },
  { coffees: 3, label: 'Late-Night Brew', tag: 'Popular' },
  { coffees: 5, label: 'Developer Fuel', tag: 'Supporter' },
  { coffees: 10, label: 'Open-Source Patron', tag: 'Legend' }
];

const BUILDER_HIGHLIGHTS = [
  {
    icon: Code2,
    tag: '01 / STACK',
    title: 'Full-Stack Web Systems',
    detail:
      'Modular React, Vite, and Tailwind CSS interfaces backed by Node.js, Express, MongoDB Atlas, MySQL, and Python.'
  },
  {
    icon: Layers,
    tag: '02 / OPEN SOURCE',
    title: 'Focused Utility Apps',
    detail:
      'Maintains FinTrack alongside lightweight web and mobile utilities engineered for fast state handling and zero bloat.'
  },
  {
    icon: Cpu,
    tag: '03 / ENVIRONMENT',
    title: 'Linux & UI Craft',
    detail:
      'Built on Arch-based Linux with Wayland compositors, keyboard-driven shell workflows, and responsive light-mode surfaces.'
  }
];

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      duration: 0.14
    }
  }
};

const cardSpring = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
  }
};

export default function CreatorPage({
  user,
  onSendAnonymousContact
}) {
  const [selectedCoffees, setSelectedCoffees] = useState(3);
  const [customCoffees, setCustomCoffees] = useState('');
  const [avatarFallback, setAvatarFallback] = useState(false);

  // Anonymous Contact Form & User Thread State
  const [contactTopic, setContactTopic] = useState('Feedback');
  const [sendAnonymously, setSendAnonymously] = useState(true);
  const [contactSenderName, setContactSenderName] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [sendingContact, setSendingContact] = useState(false);
  const [contactSentNotice, setContactSentNotice] = useState('');
  const [contactError, setContactError] = useState('');
  const [myThreads, setMyThreads] = useState([]);

  // Protected Creator Inbox View State
  const [showInboxGate, setShowInboxGate] = useState(false);
  const [creatorKey, setCreatorKey] = useState('');
  const [inboxUnlocked, setInboxUnlocked] = useState(false);
  const [inboxMessages, setInboxMessages] = useState([]);
  const [inboxLoading, setInboxLoading] = useState(false);
  const [inboxError, setInboxError] = useState('');
  const [replyDrafts, setReplyDrafts] = useState({});
  const [replyingId, setReplyingId] = useState(null);

  const loadMyThreads = async () => {
    try {
      const rows = await ledgerApi.fetchMyMessages();
      setMyThreads(Array.isArray(rows) ? rows : []);
    } catch {
      // Ignore if endpoint is not yet reachable
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const rows = await ledgerApi.fetchMyMessages();
        if (!cancelled) {
          setMyThreads(Array.isArray(rows) ? rows : []);
        }
      } catch {
        // Ignore if endpoint is not yet reachable
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeCoffees = customCoffees
    ? Math.max(1, Math.floor(Number(customCoffees) || 1))
    : selectedCoffees;
  const coffeeCheckoutUrl = `${BUY_ME_A_COFFEE_URL}?coffees=${activeCoffees}`;

  const handleAnonymousContactSubmit = async (e) => {
    e.preventDefault();
    if (!contactMessage.trim() || sendingContact) return;
    setSendingContact(true);
    setContactSentNotice('');
    setContactError('');
    try {
      await onSendAnonymousContact?.({
        senderName: sendAnonymously
          ? 'Anonymous User'
          : contactSenderName.trim() || user?.name || 'Anonymous User',
        topic: contactTopic,
        message: contactMessage.trim()
      });
      setContactMessage('');
      setContactSenderName('');
      setContactSentNotice('Delivered to creator inbox.');
      await loadMyThreads();
      if (inboxUnlocked && creatorKey) {
        const refreshed = await ledgerApi.fetchCreatorInbox(creatorKey);
        setInboxMessages(refreshed);
      }
    } catch (err) {
      setContactError(err?.message || 'Failed to send message. Please try again.');
    } finally {
      setSendingContact(false);
    }
  };

  const handleUnlockInbox = async (e) => {
    e.preventDefault();
    if (!creatorKey.trim()) return;
    setInboxLoading(true);
    setInboxError('');
    try {
      const msgs = await ledgerApi.fetchCreatorInbox(creatorKey.trim());
      setInboxMessages(msgs);
      setInboxUnlocked(true);
    } catch (err) {
      setInboxError(err.message || 'Invalid Creator Key');
    } finally {
      setInboxLoading(false);
    }
  };

  const handleSendInboxReply = async (id) => {
    const replyText = (replyDrafts[id] || '').trim();
    if (!replyText) return;
    setReplyingId(id);
    try {
      const updated = await ledgerApi.replyToInboxMessage(id, replyText, creatorKey.trim());
      setInboxMessages((prev) => prev.map((m) => (m._id === id ? updated : m)));
      setReplyDrafts((prev) => ({ ...prev, [id]: '' }));
      await loadMyThreads();
    } catch (err) {
      setInboxError(err.message || 'Failed to send reply');
    } finally {
      setReplyingId(null);
    }
  };

  const handleMarkRead = async (id) => {
    try {
      const updated = await ledgerApi.markInboxMessageRead(id, creatorKey.trim());
      setInboxMessages((prev) => prev.map((m) => (m._id === id ? updated : m)));
    } catch (err) {
      setInboxError(err.message || 'Failed to mark message as read');
    }
  };

  const handleDeleteInboxMsg = async (id) => {
    try {
      await ledgerApi.deleteInboxMessage(id, creatorKey.trim());
      setInboxMessages((prev) => prev.filter((m) => m._id !== id));
      await loadMyThreads();
    } catch (err) {
      setInboxError(err.message || 'Failed to delete message');
    }
  };

  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
      className="space-y-4 sm:space-y-5"
    >
      {/* BENTO ROW 1: LARGE ANIME SHOWCASE + BUILDER & SUPPORT RAIL */}
      <motion.section
        variants={cardSpring}
        className="grid grid-cols-1 lg:grid-cols-12 gap-4"
      >
        {/* Left 7 Cols: Large Anime Artwork Card */}
        <div className="lg:col-span-7 fintrack-obsidian-card p-3 sm:p-4 relative overflow-hidden flex flex-col justify-between">
          <div className="relative h-72 sm:h-96 lg:h-[420px] w-full rounded-2xl overflow-hidden bg-black/40 border border-white/10">
            {!avatarFallback ? (
              <motion.img
                src={CREATOR_IMAGE_SRC}
                alt="Creator anime artwork"
                initial={{ scale: 1.03, opacity: 0.9 }}
                animate={{ scale: 1, opacity: 1 }}
                whileHover={{ scale: 1.02 }}
                transition={{ duration: 0.45 }}
                onError={() => setAvatarFallback(true)}
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center font-hand text-5xl font-bold text-[var(--fintrack-lime)]">
                CREATOR
              </div>
            )}

            <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--fintrack-obsidian)]/90 text-[var(--fintrack-lime)] text-[10px] font-extrabold uppercase tracking-widest border border-white/10">
              <Shield className="h-3 w-3" />
              <span>Creator Studio</span>
            </div>
          </div>

          <div className="pt-3.5 px-1 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="font-hand text-3xl sm:text-4xl font-bold leading-none">
                FinTrack Builder
              </h1>
              <p className="text-xs opacity-75 mt-1">
                Open-source developer • Personal identity &amp; location kept private
              </p>
            </div>

            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowInboxGate((prev) => !prev)}
              className="fintrack-btn px-3.5 py-2 bg-white/10 hover:bg-white/20 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Inbox className="h-3.5 w-3.5 text-[var(--fintrack-lime)]" />
              <span>{inboxUnlocked ? 'Inbox Unlocked' : 'Creator Inbox'}</span>
            </motion.button>
          </div>
        </div>

        {/* Right 5 Cols: Builder Summary + Solid Lime Support Card */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="fintrack-card p-5 sm:p-6 space-y-4 flex-1 flex flex-col justify-between">
            <div className="space-y-2.5">
              <span className="px-2.5 py-0.5 rounded-full bg-[var(--fintrack-canvas)] text-[10px] font-extrabold uppercase tracking-wider text-[var(--fintrack-muted)] inline-block">
                Craft &amp; Focus
              </span>
              <h2 className="font-hand text-3xl font-bold leading-tight">
                Built for Speed &amp; Clarity
              </h2>
              <p className="text-xs sm:text-sm text-[var(--fintrack-muted)] leading-relaxed">
                Focused on crafting fast, tactile, light-mode software without tracking or bloat. Every release of FinTrack is built independently—send feedback below or fuel future updates with a coffee.
              </p>
            </div>

            <div className="pt-3 border-t border-[var(--fintrack-border)] flex flex-wrap items-center gap-1.5">
              {['React', 'Tailwind CSS', 'Node & Express', 'MongoDB Atlas', 'Arch Linux'].map(
                (tech) => (
                  <span
                    key={tech}
                    className="px-2.5 py-1 rounded-full bg-[var(--fintrack-canvas)] text-[11px] font-mono-num font-semibold"
                  >
                    {tech}
                  </span>
                )
              )}
            </div>
          </div>

          <motion.div
            whileHover={{ y: -3 }}
            transition={{ type: 'spring', stiffness: 400, damping: 25 }}
            className="rounded-[var(--sketch-radius)] bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] p-5 sm:p-6 flex flex-col justify-between border border-black/10"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full bg-black/10 text-[10px] font-extrabold uppercase tracking-wider">
                  Buy Me a Coffee
                </span>
                <Coffee className="h-5 w-5 stroke-[2.4]" />
              </div>

              <h2 className="font-hand text-3xl font-bold leading-tight">
                Fuel Open-Source Releases
              </h2>
              <p className="text-xs opacity-80 leading-relaxed">
                Support ongoing hosting, database uptime, and new FinTrack features.
              </p>
            </div>

            <div className="pt-4 space-y-2">
              <p className="font-mono-num text-[11px] font-bold opacity-75 truncate">
                buymeacoffee.com/amaterasu_106
              </p>
              <motion.a
                href={coffeeCheckoutUrl}
                target="_blank"
                rel="noopener noreferrer"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                className="w-full fintrack-btn py-3 px-4 bg-[var(--fintrack-obsidian)] text-[var(--fintrack-obsidian-ink)] text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm"
              >
                <Coffee className="h-4 w-4 text-[var(--fintrack-lime)]" />
                <span>
                  Buy {activeCoffees} {activeCoffees === 1 ? 'Coffee' : 'Coffees'}
                </span>
                <ExternalLink className="h-3.5 w-3.5" />
              </motion.a>
            </div>
          </motion.div>
        </div>
      </motion.section>

      {/* PROTECTED CREATOR INBOX DRAWER */}
      <AnimatePresence>
        {showInboxGate && (
          <motion.section
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="fintrack-card p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-hand text-3xl font-bold leading-none flex items-center gap-2">
                    <Inbox className="h-5 w-5" />
                    <span>Protected Creator Inbox</span>
                  </h2>
                  <p className="text-xs text-[var(--fintrack-muted)] mt-1">
                    Unlock with your creator key to read and reply anonymously
                  </p>
                </div>
                {inboxUnlocked && (
                  <button
                    type="button"
                    onClick={() => {
                      setInboxUnlocked(false);
                      setCreatorKey('');
                      setInboxMessages([]);
                    }}
                    className="fintrack-btn px-3 py-1.5 bg-[var(--fintrack-canvas)] text-xs font-bold cursor-pointer"
                  >
                    Lock Inbox
                  </button>
                )}
              </div>

              {!inboxUnlocked ? (
                <form onSubmit={handleUnlockInbox} className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <KeyRound className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--fintrack-muted)]" />
                    <input
                      type="password"
                      required
                      value={creatorKey}
                      onChange={(e) => setCreatorKey(e.target.value)}
                      placeholder="Enter Creator Inbox Key..."
                      className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] text-sm font-mono-num focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={inboxLoading}
                    className="fintrack-btn px-5 py-2.5 bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] text-xs font-extrabold cursor-pointer"
                  >
                    {inboxLoading ? 'Unlocking...' : 'Unlock Inbox'}
                  </button>
                </form>
              ) : (
                <div className="space-y-3">
                  {inboxMessages.length === 0 ? (
                    <p className="py-6 text-center font-sketch text-xl text-[var(--fintrack-muted)]">
                      No messages in your inbox yet.
                    </p>
                  ) : (
                    inboxMessages.map((msg) => (
                      <div
                        key={msg._id}
                        className="p-4 rounded-2xl bg-[var(--fintrack-canvas)] space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2.5 py-0.5 rounded-full bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] text-[10px] font-extrabold uppercase">
                                {msg.topic}
                              </span>
                              <span className="font-bold text-xs">{msg.senderName}</span>
                              <span className="text-[11px] text-[var(--fintrack-muted)]">
                                {new Date(msg.createdAt).toLocaleString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </span>
                            </div>
                            <p className="font-sketch text-lg break-words">{msg.message}</p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {!msg.isRead && (
                              <button
                                type="button"
                                onClick={() => handleMarkRead(msg._id)}
                                title="Mark as read"
                                className="h-8 w-8 rounded-full bg-emerald-500/15 text-emerald-700 flex items-center justify-center cursor-pointer"
                              >
                                <CheckCheck className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteInboxMsg(msg._id)}
                              title="Delete message"
                              className="h-8 w-8 rounded-full bg-rose-500/15 text-rose-600 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {msg.adminReply && (
                          <div className="p-3 rounded-xl bg-[var(--fintrack-card)] border border-[var(--fintrack-border)] text-xs space-y-1">
                            <p className="font-bold text-[var(--fintrack-muted)]">
                              Your Anonymous Reply
                            </p>
                            <p>{msg.adminReply}</p>
                          </div>
                        )}

                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={replyDrafts[msg._id] || ''}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({ ...prev, [msg._id]: e.target.value }))
                            }
                            placeholder="Write an anonymous reply to user..."
                            className="flex-1 px-3.5 py-2 rounded-xl bg-[var(--fintrack-card)] text-[var(--fintrack-ink)] text-xs focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={replyingId === msg._id || !(replyDrafts[msg._id] || '').trim()}
                            onClick={() => handleSendInboxReply(msg._id)}
                            className="fintrack-btn px-3.5 py-2 bg-[var(--fintrack-obsidian)] text-[var(--fintrack-obsidian-ink)] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <Reply className="h-3.5 w-3.5 text-[var(--fintrack-lime)]" />
                            <span>{replyingId === msg._id ? 'Sending...' : 'Reply'}</span>
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {inboxError && <p className="text-xs font-bold text-rose-600">{inboxError}</p>}
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* BENTO ROW 2: ABOUT THE BUILDER (3-COLUMN CRAFT GRID) */}
      <motion.section
        variants={cardSpring}
        className="fintrack-card p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-hand text-3xl sm:text-4xl font-bold leading-none flex items-center gap-2">
              <Terminal className="h-5 w-5" />
              <span>About the Builder</span>
            </h2>
            <p className="text-xs text-[var(--fintrack-muted)] mt-1">
              Engineering craft behind FinTrack and open-source tools
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-[var(--fintrack-canvas)] font-mono-num text-[11px] font-bold text-[var(--fintrack-muted)]">
            CODE ONLY
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {BUILDER_HIGHLIGHTS.map(({ icon: Icon, tag, title, detail }) => (
            <motion.div
              key={title}
              whileHover={{ y: -4 }}
              transition={{ type: 'spring', stiffness: 380, damping: 24 }}
              className="p-4 rounded-2xl bg-[var(--fintrack-canvas)] border border-[var(--fintrack-border)] flex flex-col justify-between space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[var(--fintrack-muted)]">
                  {tag}
                </span>
                <div className="h-8 w-8 rounded-xl bg-[var(--fintrack-obsidian)] text-[var(--fintrack-lime)] flex items-center justify-center">
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div>
                <h3 className="font-bold text-sm">{title}</h3>
                <p className="text-xs text-[var(--fintrack-muted)] leading-relaxed mt-1">
                  {detail}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.section>

      {/* BENTO ROW 3: BUY ME A COFFEE TIER SELECTOR + ANONYMOUS INBOX */}
      <motion.div
        variants={cardSpring}
        className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
      >
        {/* Left 5 Cols: Buy Me a Coffee Selector */}
        <section className="lg:col-span-5 fintrack-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-hand text-3xl font-bold leading-none flex items-center gap-2">
                <Coffee className="h-5 w-5" />
                <span>Buy Me a Coffee</span>
              </h2>
              <p className="text-xs text-[var(--fintrack-muted)] mt-1">
                Voluntary tip for open-source work (no app features unlocked)
              </p>
            </div>
            <Sparkles className="h-5 w-5 text-[var(--fintrack-muted)]" />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {COFFEE_TIERS.map((tier) => {
              const isSelected = !customCoffees && selectedCoffees === tier.coffees;
              return (
                <motion.button
                  key={tier.coffees}
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    setSelectedCoffees(tier.coffees);
                    setCustomCoffees('');
                  }}
                  className={`p-3.5 rounded-2xl text-left transition cursor-pointer border ${
                    isSelected
                      ? 'bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] border-black/15 shadow-sm'
                      : 'bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] border-transparent hover:border-[var(--fintrack-border)]'
                  }`}
                >
                  <span className="text-[10px] font-extrabold uppercase tracking-wider opacity-70 block">
                    {tier.tag}
                  </span>
                  <span className="font-mono-num text-lg font-extrabold block mt-0.5">
                    {tier.coffees} {tier.coffees === 1 ? 'Coffee' : 'Coffees'}
                  </span>
                  <span className="font-sketch text-sm opacity-85 block truncate">
                    {tier.label}
                  </span>
                </motion.button>
              );
            })}
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase mb-1 text-[var(--fintrack-muted)]">
              Custom Coffee Count
            </label>
            <input
              type="number"
              min="1"
              value={customCoffees}
              onChange={(e) => setCustomCoffees(e.target.value)}
              placeholder="e.g., 7"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] font-mono-num text-sm focus:outline-none"
            />
          </div>

          <motion.a
            href={coffeeCheckoutUrl}
            target="_blank"
            rel="noopener noreferrer"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            className="w-full fintrack-btn py-3 px-4 bg-[var(--fintrack-obsidian)] text-[var(--fintrack-obsidian-ink)] text-xs font-extrabold flex items-center justify-center gap-2"
          >
            <Coffee className="h-4 w-4 text-[var(--fintrack-lime)]" />
            <span>
              Continue ({activeCoffees} {activeCoffees === 1 ? 'Coffee' : 'Coffees'})
            </span>
            <ExternalLink className="h-3.5 w-3.5" />
          </motion.a>
        </section>

        {/* Right 7 Cols: Anonymous Contact & Replies */}
        <section className="lg:col-span-7 fintrack-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-hand text-3xl font-bold leading-none flex items-center gap-2">
                <Send className="h-5 w-5" />
                <span>Anonymous Contact</span>
              </h2>
              <p className="text-xs text-[var(--fintrack-muted)] mt-1">
                Direct message to the creator without sharing personal details
              </p>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => setSendAnonymously((prev) => !prev)}
              className={`fintrack-btn px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                sendAnonymously
                  ? 'bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)]'
                  : 'bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)]'
              }`}
            >
              {sendAnonymously ? 'Sender: Anonymous' : 'Sender: Named'}
            </motion.button>
          </div>

          <form onSubmit={handleAnonymousContactSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase mb-1 text-[var(--fintrack-muted)]">
                  Topic
                </label>
                <select
                  value={contactTopic}
                  onChange={(e) => setContactTopic(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] text-sm font-semibold focus:outline-none cursor-pointer"
                >
                  <option value="Feedback">Feedback</option>
                  <option value="Bug Report">Bug Report</option>
                  <option value="Feature Request">Feature Request</option>
                  <option value="General">General</option>
                </select>
              </div>

              {!sendAnonymously && (
                <div>
                  <label className="block text-[11px] font-bold uppercase mb-1 text-[var(--fintrack-muted)]">
                    Your Display Name
                  </label>
                  <input
                    type="text"
                    value={contactSenderName}
                    onChange={(e) => setContactSenderName(e.target.value)}
                    placeholder="Optional display name"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] text-sm font-semibold focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase mb-1 text-[var(--fintrack-muted)]">
                Message
              </label>
              <textarea
                rows={3}
                required
                maxLength={1000}
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                placeholder="Write a message, bug report, or feature idea..."
                className="w-full px-4 py-2.5 rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] font-sketch text-lg focus:outline-none resize-none"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              {contactError ? (
                <span className="text-xs font-bold text-rose-500">{contactError}</span>
              ) : (
                <span className="text-xs font-bold text-[var(--fintrack-positive)]">{contactSentNotice}</span>
              )}
              <motion.button
                type="submit"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                disabled={sendingContact || !contactMessage.trim()}
                className="fintrack-btn px-5 py-2.5 bg-[var(--fintrack-obsidian)] text-[var(--fintrack-obsidian-ink)] text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5 text-[var(--fintrack-lime)]" />
                <span>{sendingContact ? 'Sending...' : 'Send Message'}</span>
              </motion.button>
            </div>
          </form>

          {/* User's Sent Messages & Creator Replies */}
          {myThreads.length > 0 && (
            <div className="pt-4 border-t border-[var(--fintrack-border)] space-y-2.5">
              <p className="text-[11px] font-bold uppercase text-[var(--fintrack-muted)]">
                Your Thread &amp; Creator Replies
              </p>
              {myThreads.map((item) => (
                <motion.div
                  key={item._id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-3.5 rounded-2xl bg-[var(--fintrack-canvas)] space-y-2"
                >
                  <div className="flex items-center justify-between text-[11px] text-[var(--fintrack-muted)]">
                    <span className="font-bold uppercase">{item.topic}</span>
                    <span>
                      {new Date(item.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short'
                      })}
                    </span>
                  </div>
                  <p className="font-sketch text-base break-words">{item.message}</p>
                  {item.adminReply && (
                    <div className="p-3 rounded-xl bg-[var(--fintrack-card)] border border-[var(--fintrack-border)] text-xs space-y-0.5">
                      <p className="font-extrabold text-[var(--fintrack-ink)]">
                        Creator (Anonymous)
                      </p>
                      <p className="text-[var(--fintrack-muted)]">{item.adminReply}</p>
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
          )}
        </section>
      </motion.div>
    </motion.div>
  );
}