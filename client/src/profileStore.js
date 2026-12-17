const PROFILE_KEY = 'billbuddy-profile';
const PREFS_KEY = 'billbuddy-prefs';
const PASSWORD_KEY = 'billbuddy-local-password';
const PIN_KEY = 'billbuddy-app-pin';
const CATEGORIES_KEY = 'billbuddy-categories';
const SESSION_KEY = 'billbuddy-unlocked';

const DEFAULT_PROFILE = {
  fullName: 'Yeshitha P',
  email: '',
  phone: '',
  accountType: 'Personal Account',
};

export const REMINDER_LEAD_OPTIONS = [1, 3, 5, 7];

export const DASHBOARD_CARD_KEYS = ['monthly', 'paid', 'pending', 'overdue', 'upcoming'];

const DEFAULT_PREFS = {
  currency: 'INR',
  remindersEnabled: true,
  reminderLeadDays: 3,
  overdueNotifications: true,
  dueReminders: true,
  paymentReminders: true,
  subscriptionReminders: true,
  emailEnabled: false,
  smsEnabled: true,
  reminderTime: '09:00',
  browserNotifications: false,
  timezone: 'Asia/Kolkata',
  hideAmounts: false,
  appLockEnabled: false,
  biometricEnabled: false,
  dateFormat: 'dmy',
  weekStartsOn: 0,
  defaultRecurrence: 'none',
  dashboardCards: {
    monthly: true,
    paid: true,
    pending: true,
    overdue: true,
    upcoming: true,
  },
};

export const BUILTIN_CATEGORIES = [
  { id: 'rent', name: 'Rent', icon: '⌂', color: '#1f5f8b', builtIn: true },
  { id: 'utilities', name: 'Utilities', icon: '⚡', color: '#b45309', builtIn: true },
  { id: 'internet', name: 'Internet', icon: '⌁', color: '#0f6e7a', builtIn: true },
  { id: 'mobile', name: 'Mobile', icon: '☎', color: '#5b4b8a', builtIn: true },
  { id: 'subscription', name: 'Subscription', icon: '▶', color: '#1f7a4c', builtIn: true },
  { id: 'loan', name: 'Loan', icon: '₹', color: '#8a4b2f', builtIn: true },
  { id: 'insurance', name: 'Insurance', icon: '✚', color: '#3d5a80', builtIn: true },
  { id: 'other', name: 'Other', icon: '▣', color: '#5b6b80', builtIn: true },
];

export const CATEGORY_ICONS = ['⌂', '⚡', '⌁', '☎', '▶', '₹', '✚', '▣', '♥', '✎', '☕', '★'];
export const CATEGORY_COLORS = ['#1f5f8b', '#1f7a4c', '#b45309', '#b42318', '#5b4b8a', '#0f6e7a', '#8a4b2f', '#3d5a80'];

export const CURRENCY_OPTIONS = [
  { value: 'INR', label: 'INR — Indian Rupee (₹)', locale: 'en-IN' },
  { value: 'USD', label: 'USD — US Dollar ($)', locale: 'en-US' },
  { value: 'EUR', label: 'EUR — Euro (€)', locale: 'en-IE' },
  { value: 'GBP', label: 'GBP — British Pound (£)', locale: 'en-GB' },
];

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { ...fallback };
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return { ...fallback };
  }
}

export function loadProfile() {
  const data = readJson(PROFILE_KEY, DEFAULT_PROFILE);
  // Prefer the real workspace name when older empty/"My Profile" values are stored
  if (!String(data.fullName || '').trim() || data.fullName === 'My Profile') {
    data.fullName = DEFAULT_PROFILE.fullName;
  }
  if (!data.accountType) data.accountType = DEFAULT_PROFILE.accountType;
  return data;
}

export function saveProfile(profile) {
  const next = {
    fullName: String(profile.fullName || '').trim(),
    email: String(profile.email || '').trim(),
    phone: String(profile.phone || '').trim(),
    accountType: profile.accountType || 'Personal Account',
  };
  localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
  return next;
}

function normalizeLead(value) {
  const lead = Number(value);
  if (REMINDER_LEAD_OPTIONS.includes(lead)) return lead;
  if (lead === 2) return 3;
  return 3;
}

function normalizePrefs(prefs = {}) {
  const cards = {};
  for (const key of DASHBOARD_CARD_KEYS) {
    cards[key] = prefs.dashboardCards?.[key] !== false;
  }
  const week = Number(prefs.weekStartsOn) === 1 ? 1 : 0;
  const dateFormat = ['dmy', 'mdy', 'iso'].includes(prefs.dateFormat) ? prefs.dateFormat : 'dmy';
  const recurrence = ['none', 'weekly', 'monthly', 'quarterly', 'yearly'].includes(prefs.defaultRecurrence)
    ? prefs.defaultRecurrence
    : 'none';
  return {
    currency: prefs.currency || 'INR',
    remindersEnabled: prefs.remindersEnabled !== false,
    reminderLeadDays: normalizeLead(prefs.reminderLeadDays),
    overdueNotifications: prefs.overdueNotifications !== false,
    dueReminders: prefs.dueReminders !== false,
    paymentReminders: prefs.paymentReminders !== false,
    subscriptionReminders: prefs.subscriptionReminders !== false,
    emailEnabled: Boolean(prefs.emailEnabled),
    smsEnabled: prefs.smsEnabled !== false,
    reminderTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(prefs.reminderTime || '') ? prefs.reminderTime : '09:00',
    browserNotifications: Boolean(prefs.browserNotifications),
    timezone: prefs.timezone || 'Asia/Kolkata',
    hideAmounts: Boolean(prefs.hideAmounts),
    appLockEnabled: Boolean(prefs.appLockEnabled),
    biometricEnabled: Boolean(prefs.biometricEnabled),
    dateFormat,
    weekStartsOn: week,
    defaultRecurrence: recurrence,
    dashboardCards: cards,
  };
}

export function loadPrefs() {
  return normalizePrefs(readJson(PREFS_KEY, DEFAULT_PREFS));
}

export function savePrefs(prefs) {
  const next = normalizePrefs({ ...loadPrefs(), ...prefs, dashboardCards: {
    ...loadPrefs().dashboardCards,
    ...(prefs.dashboardCards || {}),
  } });
  localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  return next;
}

export function loadCategories() {
  let stored = [];
  try {
    stored = JSON.parse(localStorage.getItem(CATEGORIES_KEY) || '[]');
    if (!Array.isArray(stored)) stored = [];
  } catch {
    stored = [];
  }
  const builtins = BUILTIN_CATEGORIES.map((base) => {
    const saved = stored.find((item) => item.id === base.id);
    return {
      ...base,
      icon: saved?.icon || base.icon,
      color: saved?.color || base.color,
    };
  });
  const custom = stored
    .filter((item) => item && !item.builtIn && String(item.name || '').trim())
    .map((item) => ({
      id: item.id || `custom-${item.name}`,
      name: String(item.name).trim().slice(0, 40),
      icon: item.icon || '▣',
      color: item.color || '#1f5f8b',
      builtIn: false,
    }));
  return [...builtins, ...custom];
}

export function saveCategories(categories) {
  const builtins = BUILTIN_CATEGORIES.map((base) => {
    const saved = categories.find((item) => item.id === base.id) || base;
    return { ...base, icon: saved.icon || base.icon, color: saved.color || base.color };
  });
  const custom = categories
    .filter((item) => item && !item.builtIn && String(item.name || '').trim())
    .map((item) => ({
      id: item.id || `custom-${Date.now()}`,
      name: String(item.name).trim().slice(0, 40),
      icon: item.icon || '▣',
      color: item.color || '#1f5f8b',
      builtIn: false,
    }));
  const unique = [];
  const names = new Set(builtins.map((item) => item.name.toLowerCase()));
  for (const item of custom) {
    const key = item.name.toLowerCase();
    if (names.has(key)) continue;
    names.add(key);
    unique.push(item);
  }
  const saved = [...builtins, ...unique];
  localStorage.setItem(CATEGORIES_KEY, JSON.stringify(saved));
  return saved;
}

export function hasAppPin() {
  return Boolean(localStorage.getItem(PIN_KEY));
}

export function verifyAppPin(pin) {
  const saved = localStorage.getItem(PIN_KEY);
  if (!saved) return false;
  return saved === String(pin || '');
}

export function setAppPin(pin) {
  localStorage.setItem(PIN_KEY, String(pin));
}

export function clearAppPin() {
  localStorage.removeItem(PIN_KEY);
}

export function isSessionUnlocked() {
  return sessionStorage.getItem(SESSION_KEY) === '1';
}

export function markSessionUnlocked() {
  sessionStorage.setItem(SESSION_KEY, '1');
}

export function clearSessionUnlock() {
  sessionStorage.removeItem(SESSION_KEY);
}

export function getInitials(fullName) {
  const compact = String(fullName || '').replace(/\s+/g, '');
  if (!compact) return '?';
  if (compact.length === 1) return compact.toUpperCase();
  return `${compact.charAt(0)}${compact.charAt(compact.length - 1)}`.toUpperCase();
}

export function hasLocalPassword() {
  return Boolean(localStorage.getItem(PASSWORD_KEY));
}

export function verifyLocalPassword(password) {
  const saved = localStorage.getItem(PASSWORD_KEY);
  if (!saved) return true;
  return saved === password;
}

export function setLocalPassword(password) {
  localStorage.setItem(PASSWORD_KEY, password);
}

export function clearLocalPassword() {
  localStorage.removeItem(PASSWORD_KEY);
}
