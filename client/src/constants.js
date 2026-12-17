export const CATEGORIES = [
  'Rent',
  'Utilities',
  'Internet',
  'Mobile',
  'Subscription',
  'Loan',
  'Insurance',
  'Other',
];

export const RECURRENCE_OPTIONS = [
  { value: 'none', label: 'One-time payment' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
];

export const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'pending', label: 'Pending' },
  { value: 'paid', label: 'Paid' },
];

export function recurrenceLabel(value) {
  return RECURRENCE_OPTIONS.find((option) => option.value === value)?.label || 'One-time payment';
}

/** Active display currency — updated from profile preferences. */
let activeCurrency = 'INR';
let activeLocale = 'en-IN';
let activeDateFormat = 'dmy';
let hideAmounts = false;

const CURRENCY_LOCALES = {
  INR: 'en-IN',
  USD: 'en-US',
  EUR: 'en-IE',
  GBP: 'en-GB',
};

export function setActiveCurrency(currency = 'INR') {
  activeCurrency = CURRENCY_LOCALES[currency] ? currency : 'INR';
  activeLocale = CURRENCY_LOCALES[activeCurrency];
}

export function getActiveCurrency() {
  return activeCurrency;
}

export function setActiveDateFormat(format = 'dmy') {
  activeDateFormat = ['dmy', 'mdy', 'iso'].includes(format) ? format : 'dmy';
}

export function setHideAmounts(hidden) {
  hideAmounts = Boolean(hidden);
}

export function formatCurrency(amount) {
  if (hideAmounts) return '••••';
  return new Intl.NumberFormat(activeLocale, {
    style: 'currency',
    currency: activeCurrency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  if (activeDateFormat === 'iso') {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  if (activeDateFormat === 'mdy') {
    return new Intl.DateTimeFormat('en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  }
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/** Local calendar date as YYYY-MM-DD for <input type="date"> */
export function toInputDate(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
