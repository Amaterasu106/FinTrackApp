export const THEMES = {
  paper: {
    id: 'paper',
    label: 'Warm Paper',
    isPremium: false,
    bg: '#F6F3EC',
    card: '#FFFFFF',
    ink: '#18181B',
    muted: '#63615B',
    obsidian: '#18181B',
    obsidianInk: '#FAFAFA',
    lime: '#C2F249',
    limeInk: '#14180A',
    border: 'rgba(24, 24, 27, 0.09)',
    shadow: '0 2px 10px rgba(24, 24, 27, 0.05)',
    positive: '#059669',
    warning: '#B45309'
  },
  orange: {
    id: 'orange',
    label: 'Orange',
    isPremium: true,
    bg: '#FFF5ED',
    card: '#FFFFFF',
    ink: '#2B1406',
    muted: '#7C4D30',
    obsidian: '#431906',
    obsidianInk: '#FFF8F3',
    lime: '#FF8A34',
    limeInk: '#1F0B00',
    border: 'rgba(67, 25, 6, 0.11)',
    shadow: '0 2px 12px rgba(67, 25, 6, 0.06)',
    positive: '#059669',
    warning: '#C2410C'
  },
  matcha: {
    id: 'matcha',
    label: 'Matcha',
    isPremium: true,
    bg: '#EFF4EC',
    card: '#FCFDFB',
    ink: '#14261C',
    muted: '#4B6354',
    obsidian: '#163022',
    obsidianInk: '#F4FAF5',
    lime: '#86EFAC',
    limeInk: '#0F291A',
    border: 'rgba(20, 38, 28, 0.10)',
    shadow: '0 2px 10px rgba(20, 38, 28, 0.05)',
    positive: '#047857',
    warning: '#B45309'
  },
  midnight: {
    id: 'midnight',
    label: 'Midnight',
    isPremium: true,
    bg: '#0B0E14',
    card: '#151A24',
    ink: '#F1F5F9',
    muted: '#94A3B8',
    obsidian: '#1E2636',
    obsidianInk: '#F8FAFC',
    lime: '#BEF264',
    limeInk: '#0F1705',
    border: 'rgba(241, 245, 249, 0.12)',
    shadow: '0 4px 16px rgba(0, 0, 0, 0.35)',
    positive: '#34D399',
    warning: '#FBBF24'
  }
};

export const DEFAULT_CUSTOM_THEME = {
  bg: '#F5F0FF',
  card: '#FFFFFF',
  ink: '#1E1B4B',
  obsidian: '#312E81',
  lime: '#F472B6'
};

export const CUSTOM_THEME_PRESETS = [
  {
    name: 'Lavender Pop',
    colors: { bg: '#F5F0FF', card: '#FFFFFF', ink: '#1E1B4B', obsidian: '#312E81', lime: '#F472B6' }
  },
  {
    name: 'Terracotta',
    colors: { bg: '#FDF3EC', card: '#FFFDFB', ink: '#2A1810', obsidian: '#431407', lime: '#FDBA74' }
  },
  {
    name: 'Cyber Plum',
    colors: { bg: '#130F1D', card: '#1E182E', ink: '#F5F3FF', obsidian: '#2E2348', lime: '#34D399' }
  },
  {
    name: 'Rosewood',
    colors: { bg: '#FFF1F2', card: '#FFFFFF', ink: '#3F0E1D', obsidian: '#4C0519', lime: '#FDA4AF' }
  }
];

function parseHexRgb(hex) {
  if (typeof hex !== 'string') return null;
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
}

function getRelativeLuminance(hex) {
  const rgb = parseHexRgb(hex);
  if (!rgb) return 0.5;
  const toLinear = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

function getContrastInk(bgHex, darkInk = '#0F172A', lightInk = '#F8FAFC') {
  return getRelativeLuminance(bgHex) > 0.36 ? darkInk : lightInk;
}

function mixHex(hexA, hexB, weightB = 0.35) {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  if (!a || !b) return hexA;
  const wA = 1 - weightB;
  const toHex = (n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');
  return `#${toHex(a.r * wA + b.r * weightB)}${toHex(a.g * wA + b.g * weightB)}${toHex(a.b * wA + b.b * weightB)}`;
}

export function buildCustomThemePalette(rawCustom = {}) {
  const bg = parseHexRgb(rawCustom?.bg) ? rawCustom.bg : DEFAULT_CUSTOM_THEME.bg;
  const card = parseHexRgb(rawCustom?.card) ? rawCustom.card : DEFAULT_CUSTOM_THEME.card;
  const ink = parseHexRgb(rawCustom?.ink) ? rawCustom.ink : DEFAULT_CUSTOM_THEME.ink;
  const obsidian = parseHexRgb(rawCustom?.obsidian) ? rawCustom.obsidian : DEFAULT_CUSTOM_THEME.obsidian;
  const lime = parseHexRgb(rawCustom?.lime) ? rawCustom.lime : DEFAULT_CUSTOM_THEME.lime;

  const isDarkCard = getRelativeLuminance(card) < 0.25;
  const inkRgb = parseHexRgb(ink) || { r: 24, g: 24, b: 27 };

  return {
    id: 'custom',
    label: 'Custom',
    isPremium: true,
    bg,
    card,
    ink,
    muted: mixHex(ink, card, 0.38),
    obsidian,
    obsidianInk: getContrastInk(obsidian),
    lime,
    limeInk: getContrastInk(lime),
    border: `rgba(${inkRgb.r}, ${inkRgb.g}, ${inkRgb.b}, ${isDarkCard ? 0.14 : 0.1})`,
    shadow: isDarkCard
      ? '0 4px 16px rgba(0, 0, 0, 0.35)'
      : `0 2px 12px rgba(${inkRgb.r}, ${inkRgb.g}, ${inkRgb.b}, 0.06)`,
    positive: isDarkCard ? '#34D399' : '#059669',
    warning: isDarkCard ? '#FBBF24' : '#B45309'
  };
}

export function resolveThemePalette(themeKey, customTheme) {
  if (themeKey === 'custom') {
    return buildCustomThemePalette(customTheme);
  }
  const normalizedKey = themeKey === 'blueprint' ? 'orange' : themeKey;
  return THEMES[normalizedKey] || THEMES.paper;
}

export function applyThemePaletteToRoot(themeKey, palette, settings = {}) {
  const root = document.documentElement;
  root.setAttribute('data-theme', themeKey);
  root.style.setProperty('--fintrack-canvas', palette.bg);
  root.style.setProperty('--fintrack-card', palette.card);
  root.style.setProperty('--fintrack-ink', palette.ink);
  root.style.setProperty('--fintrack-muted', palette.muted);
  root.style.setProperty('--fintrack-obsidian', palette.obsidian);
  root.style.setProperty('--fintrack-obsidian-ink', palette.obsidianInk);
  root.style.setProperty('--fintrack-lime', palette.lime);
  root.style.setProperty('--fintrack-lime-ink', palette.limeInk);
  root.style.setProperty('--fintrack-border', palette.border);
  root.style.setProperty('--fintrack-shadow', palette.shadow);
  root.style.setProperty('--fintrack-positive', palette.positive);
  root.style.setProperty('--fintrack-warning', palette.warning);
  root.style.fontSize = `${(settings?.fontScale || 1) * 16}px`;

  const wobble = settings?.sketchIntensity ?? 65;
  if (wobble === 0) {
    root.style.setProperty('--sketch-radius', '16px');
  } else {
    root.style.setProperty('--sketch-radius', `${Math.round(18 + wobble * 0.1)}px`);
  }
}

export const THEME_LIST = Object.values(THEMES);
