import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Sliders,
  Lock,
  Sparkles,
  Type,
  Coins,
  Grid,
  Check,
  Palette,
  RotateCcw,
  ShieldCheck
} from 'lucide-react';
import PrivacyPolicyModal from '../components/PrivacyPolicyModal';
import {
  THEME_LIST,
  DEFAULT_CUSTOM_THEME,
  CUSTOM_THEME_PRESETS,
  buildCustomThemePalette,
  applyThemePaletteToRoot
} from '../utils/themes';

const CUSTOM_COLOR_FIELDS = [
  { key: 'bg', label: 'Canvas' },
  { key: 'card', label: 'Cards' },
  { key: 'ink', label: 'Text Ink' },
  { key: 'obsidian', label: 'Dark Dock' },
  { key: 'lime', label: 'Accent' }
];

const PAPER_PATTERNS = [
  { id: 'plain', label: 'Clean Paper' },
  { id: 'dots', label: 'Dot Grid' },
  { id: 'lined', label: 'Ruled Lines' },
  { id: 'grid', label: 'Graph Grid' }
];

const CURRENCIES = [
  { symbol: '₹', label: 'INR (₹)' },
  { symbol: '$', label: 'USD ($)' },
  { symbol: '€', label: 'EUR (€)' },
  { symbol: '£', label: 'GBP (£)' }
];

const FONT_SCALES = [
  { value: 0.9, label: 'Compact' },
  { value: 1, label: 'Default' },
  { value: 1.1, label: 'Large' }
];

export default function SettingsPage({ user, settings = {}, onUpdateSettings }) {
  const [pinDraft, setPinDraft] = useState(null);
  const [pinSaved, setPinSaved] = useState(false);
  const [pinError, setPinError] = useState('');
  const [sliderDraft, setSliderDraft] = useState(null);
  const [customDraft, setCustomDraft] = useState(null);
  const [savingCustom, setSavingCustom] = useState(false);
  const [themeNotice, setThemeNotice] = useState('');
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const canUseCustomThemes = Boolean(user?.entitlements?.customThemes);
  const rawActiveTheme = settings.theme || 'paper';
  const activeTheme = rawActiveTheme === 'blueprint' ? 'orange' : rawActiveTheme;
  const activePattern = settings.paperPattern || 'plain';
  const activeCurrency = settings.currencySymbol || '₹';
  const activeScale = settings.fontScale || 1;
  const sketchIntensity = sliderDraft ?? settings.sketchIntensity ?? 65;
  const displayedPin = pinDraft ?? settings.appLockPin ?? '1234';
  const appLockEnabled = Boolean(settings.appLockEnabled);
  const activeCustomColors = {
    ...DEFAULT_CUSTOM_THEME,
    ...(settings.customTheme || {}),
    ...(customDraft || {})
  };

  const handleSelectTheme = async (themeObj) => {
    setThemeNotice('');
    if (themeObj.isPremium && !canUseCustomThemes) {
      setThemeNotice('This theme is available on enabled accounts.');
      return;
    }
    try {
      const payload =
        themeObj.id === 'custom'
          ? { theme: 'custom', customTheme: activeCustomColors }
          : { theme: themeObj.id };
      await onUpdateSettings?.(payload);
    } catch (err) {
      setThemeNotice(err?.message || 'Unable to update theme');
    }
  };

  const handleCustomColorChange = (key, hexValue) => {
    const nextColors = {
      ...activeCustomColors,
      [key]: hexValue
    };
    setCustomDraft(nextColors);
    applyThemePaletteToRoot('custom', buildCustomThemePalette(nextColors), settings);
  };

  const handleSaveCustomTheme = async (colorsToSave = activeCustomColors) => {
    if (!canUseCustomThemes || savingCustom) return;
    setSavingCustom(true);
    setThemeNotice('');
    try {
      await onUpdateSettings?.({
        theme: 'custom',
        customTheme: colorsToSave
      });
      setCustomDraft(null);
    } catch (err) {
      setThemeNotice(err?.message || 'Unable to save custom theme');
    } finally {
      setSavingCustom(false);
    }
  };

  const handleSavePin = async (e) => {
    e.preventDefault();
    setPinError('');
    if (displayedPin.length !== 4) return;
    try {
      await onUpdateSettings?.({ appLockPin: displayedPin });
      setPinDraft(null);
      setPinSaved(true);
      setTimeout(() => setPinSaved(false), 2000);
    } catch (err) {
      setPinError(err?.message || 'Failed to save PIN');
    }
  };

  const commitSketchIntensity = async (value) => {
    setSliderDraft(null);
    if (value === (settings.sketchIntensity ?? 65)) return;
    try {
      await onUpdateSettings?.({ sketchIntensity: value });
    } catch {
      // Toast handled by parent
    }
  };

  const currentThemeMeta =
    activeTheme === 'custom'
      ? { id: 'custom', label: 'Custom Palette' }
      : THEME_LIST.find((t) => t.id === activeTheme) || THEME_LIST[0];

  const themeOptions = [
    ...THEME_LIST,
    {
      id: 'custom',
      label: 'Custom',
      isPremium: true,
      bg: activeCustomColors.bg,
      lime: activeCustomColors.lime
    }
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* HEADER */}
      <header className="fintrack-card px-5 py-4 sm:px-6 sm:py-5 flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--fintrack-muted)]">
            FinTrack Preferences
          </p>
          <h1 className="font-hand text-3xl sm:text-4xl font-bold leading-none mt-0.5">
            Settings
          </h1>
        </div>
        <div className="h-11 w-11 rounded-2xl bg-[var(--fintrack-obsidian)] text-[var(--fintrack-lime)] flex items-center justify-center shrink-0">
          <Sliders className="h-5 w-5" />
        </div>
      </header>

      {/* ACTIVE THEME BANNER */}
      <section className="fintrack-obsidian-card p-5 sm:p-6 flex items-center justify-between gap-4">
        <div>
          <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-[var(--fintrack-lime)] text-[10px] font-extrabold uppercase tracking-wider">
            {canUseCustomThemes ? 'Custom Themes Unlocked' : 'Standard Edition'}
          </span>
          <h2 className="font-hand text-2xl sm:text-3xl font-bold mt-1">
            {currentThemeMeta.label}
          </h2>
        </div>
        <Sparkles className="h-6 w-6 text-[var(--fintrack-lime)] shrink-0" />
      </section>

      {/* THEME & NOTEBOOK SURFACE */}
      <section className="fintrack-card p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="font-hand text-3xl font-bold leading-none flex items-center gap-2">
            <Grid className="h-5 w-5" />
            <span>Theme &amp; Notebook Surface</span>
          </h2>
          <p className="text-xs text-[var(--fintrack-muted)] mt-1">
            Switch color theme, background texture, text size, and card roundness
          </p>
        </div>

        {/* Theme Selector */}
        <div>
          <label className="text-xs font-bold uppercase mb-2 flex items-center gap-1.5">
            <Palette className="h-3.5 w-3.5" />
            <span>Color Theme</span>
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {themeOptions.map((t) => {
              const selected = activeTheme === t.id;
              const locked = t.isPremium && !canUseCustomThemes;
              return (
                <motion.button
                  key={t.id}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => handleSelectTheme(t)}
                  className={`py-2.5 px-3 rounded-2xl text-xs font-bold transition cursor-pointer flex items-center justify-between gap-2 ${
                    selected
                      ? 'bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] ring-2 ring-[var(--fintrack-ink)]'
                      : locked
                      ? 'bg-[var(--fintrack-canvas)] text-[var(--fintrack-muted)] opacity-65'
                      : 'bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] hover:opacity-85'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span
                      className="h-4 w-4 rounded-full border border-black/20 shrink-0 flex items-center justify-center overflow-hidden"
                      style={{
                        background:
                          t.id === 'custom'
                            ? `conic-gradient(${activeCustomColors.bg} 0 120deg, ${activeCustomColors.obsidian} 120deg 240deg, ${activeCustomColors.lime} 240deg 360deg)`
                            : `linear-gradient(135deg, ${t.bg} 50%, ${t.lime} 50%)`
                      }}
                    />
                    <span className="truncate">{t.label}</span>
                  </span>
                  {locked && <Lock className="h-3 w-3 shrink-0" />}
                </motion.button>
              );
            })}
          </div>
          {themeNotice && (
            <p className="text-xs font-bold text-[var(--fintrack-warning)] mt-2">{themeNotice}</p>
          )}

          {activeTheme === 'custom' && canUseCustomThemes && (
            <div className="mt-3 p-4 rounded-2xl bg-[var(--fintrack-canvas)] border border-[var(--fintrack-border)] space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider">
                    Custom Theme Studio
                  </p>
                  <p className="text-[11px] text-[var(--fintrack-muted)]">
                    Pick your own colors or start from a palette
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomDraft(DEFAULT_CUSTOM_THEME);
                      applyThemePaletteToRoot(
                        'custom',
                        buildCustomThemePalette(DEFAULT_CUSTOM_THEME),
                        settings
                      );
                      handleSaveCustomTheme(DEFAULT_CUSTOM_THEME);
                    }}
                    className="fintrack-btn px-3 py-1.5 bg-[var(--fintrack-card)] text-[var(--fintrack-ink)] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset</span>
                  </button>
                  <button
                    type="button"
                    disabled={savingCustom}
                    onClick={() => handleSaveCustomTheme()}
                    className="fintrack-btn px-3.5 py-1.5 bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                  >
                    <Check className="h-3 w-3" />
                    <span>{savingCustom ? 'Saving...' : 'Save Palette'}</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {CUSTOM_THEME_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => {
                      setCustomDraft(preset.colors);
                      applyThemePaletteToRoot(
                        'custom',
                        buildCustomThemePalette(preset.colors),
                        settings
                      );
                      handleSaveCustomTheme(preset.colors);
                    }}
                    className="px-2.5 py-1 rounded-full bg-[var(--fintrack-card)] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85 border border-[var(--fintrack-border)]"
                  >
                    <span
                      className="h-3 w-3 rounded-full border border-black/15 shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${preset.colors.obsidian} 50%, ${preset.colors.lime} 50%)`
                      }}
                    />
                    <span>{preset.name}</span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {CUSTOM_COLOR_FIELDS.map(({ key, label }) => (
                  <label
                    key={key}
                    className="p-2.5 rounded-xl bg-[var(--fintrack-card)] border border-[var(--fintrack-border)] flex items-center gap-2.5 cursor-pointer"
                  >
                    <input
                      type="color"
                      value={activeCustomColors[key]}
                      onChange={(e) => handleCustomColorChange(key, e.target.value)}
                      className="h-8 w-8 rounded-lg border-0 bg-transparent cursor-pointer shrink-0 p-0"
                    />
                    <div className="min-w-0">
                      <span className="block text-[11px] font-bold truncate">{label}</span>
                      <span className="block font-mono-num text-[10px] text-[var(--fintrack-muted)] uppercase">
                        {activeCustomColors[key]}
                      </span>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Paper Pattern */}
        <div>
          <label className="block text-xs font-bold uppercase mb-2">Paper Texture</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PAPER_PATTERNS.map((pat) => {
              const selected = activePattern === pat.id;
              return (
                <motion.button
                  key={pat.id}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => onUpdateSettings?.({ paperPattern: pat.id })}
                  className={`py-2.5 px-3 rounded-2xl text-xs font-bold transition cursor-pointer ${
                    selected
                      ? 'bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)]'
                      : 'bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] hover:opacity-85'
                  }`}
                >
                  {pat.label}
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* Font Scale */}
        <div>
          <label className="text-xs font-bold uppercase mb-2 flex items-center gap-1.5">
            <Type className="h-3.5 w-3.5" />
            <span>Text Size</span>
          </label>
          <div className="grid grid-cols-3 gap-2">
            {FONT_SCALES.map((item) => {
              const selected = Number(activeScale) === item.value;
              return (
                <motion.button
                  key={item.value}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => onUpdateSettings?.({ fontScale: item.value })}
                  className={`py-2.5 px-3 rounded-2xl text-xs font-bold transition cursor-pointer ${
                    selected
                      ? 'bg-[var(--fintrack-obsidian)] text-[var(--fintrack-obsidian-ink)]'
                      : 'bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] hover:opacity-85'
                  }`}
                >
                  {item.label}
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* Corner Roundness */}
        <div>
          <div className="flex items-center justify-between text-xs font-bold uppercase mb-1.5">
            <span>Card Softness</span>
            <span className="font-mono-num">{sketchIntensity}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="5"
            value={sketchIntensity}
            onChange={(e) => setSliderDraft(Number(e.target.value))}
            onPointerUp={(e) => commitSketchIntensity(Number(e.currentTarget.value))}
            onKeyUp={(e) => commitSketchIntensity(Number(e.currentTarget.value))}
            onBlur={(e) => commitSketchIntensity(Number(e.currentTarget.value))}
            className="w-full accent-[var(--fintrack-obsidian)] cursor-pointer"
          />
        </div>
      </section>

      {/* CURRENCY & SECURITY */}
      <section className="fintrack-card p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="font-hand text-3xl font-bold leading-none flex items-center gap-2">
            <Coins className="h-5 w-5" />
            <span>Currency &amp; App Lock</span>
          </h2>
        </div>

        {/* Currency Selector */}
        <div>
          <label className="block text-xs font-bold uppercase mb-2">Display Currency</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CURRENCIES.map((c) => {
              const selected = activeCurrency === c.symbol;
              return (
                <motion.button
                  key={c.symbol}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => onUpdateSettings?.({ currencySymbol: c.symbol })}
                  className={`py-2.5 px-3 rounded-2xl text-xs font-bold transition cursor-pointer ${
                    selected
                      ? 'bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)]'
                      : 'bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] hover:opacity-85'
                  }`}
                >
                  {c.label}
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* App Lock Toggle & PIN */}
        <div className="pt-3 border-t border-[var(--fintrack-border)] space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-[var(--fintrack-canvas)] flex items-center justify-center shrink-0">
                <Lock className="h-4 w-4" />
              </div>
              <div>
                <p className="font-bold text-sm">4-Digit App Lock PIN</p>
                <p className="text-xs text-[var(--fintrack-muted)]">
                  Require PIN whenever FinTrack opens
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onUpdateSettings?.({ appLockEnabled: !appLockEnabled })}
              className={`px-4 py-2 rounded-full text-xs font-extrabold transition cursor-pointer ${
                appLockEnabled
                  ? 'bg-[var(--fintrack-lime)] text-[var(--fintrack-lime-ink)]'
                  : 'bg-[var(--fintrack-canvas)] text-[var(--fintrack-muted)]'
              }`}
            >
              {appLockEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>

          <form onSubmit={handleSavePin} className="flex items-center gap-2.5">
            <input
              type="password"
              maxLength={4}
              value={displayedPin}
              onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, ''))}
              placeholder="4-digit PIN"
              className="w-36 px-3.5 py-2 rounded-2xl bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] font-mono-num text-center tracking-[0.35em] text-sm focus:outline-none"
            />
            <button
              type="submit"
              disabled={displayedPin.length !== 4}
              className="fintrack-btn px-4 py-2 bg-[var(--fintrack-obsidian)] text-[var(--fintrack-obsidian-ink)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {pinSaved ? <Check className="h-3.5 w-3.5 text-[var(--fintrack-lime)]" /> : null}
              <span>{pinSaved ? 'PIN Saved' : 'Update PIN'}</span>
            </button>
          </form>
          {pinError && <p className="text-xs font-bold text-rose-600">{pinError}</p>}
        </div>
      </section>

      {/* PRIVACY & DATA POLICY */}
      <section className="fintrack-card p-5 sm:p-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[var(--fintrack-canvas)] flex items-center justify-center shrink-0">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <p className="font-bold text-sm">Privacy &amp; Data Policy</p>
            <p className="text-xs text-[var(--fintrack-muted)]">
              View data usage, permissions, and account deletion terms
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setPrivacyOpen(true)}
          className="fintrack-btn px-4 py-2 bg-[var(--fintrack-canvas)] text-[var(--fintrack-ink)] text-xs font-bold cursor-pointer shrink-0"
        >
          View Policy
        </button>
      </section>

      <PrivacyPolicyModal isOpen={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </div>
  );
}