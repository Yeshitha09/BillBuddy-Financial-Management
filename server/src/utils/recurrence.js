import { randomUUID } from 'crypto';

export const RECURRENCE_OPTIONS = ['none', 'weekly', 'monthly', 'quarterly', 'yearly'];

/** Calendar start of today (local). */
export function startOfToday(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Normalize to noon local to avoid DST edge flips when storing. */
export function atNoon(date) {
  const d = new Date(date);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0);
}

/** Same calendar day key for duplicate checks. */
export function calendarDayKey(date) {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Add months while clamping to the last valid day of the target month.
 * Example: Jan 31 + 1 month → Feb 28/29; then +1 → Mar 31 when anchorDay is 31.
 */
export function addMonthsClamped(date, months, anchorDay) {
  const source = new Date(date);
  const targetMonthIndex = source.getMonth() + months;
  const year = source.getFullYear() + Math.floor(targetMonthIndex / 12);
  const month = ((targetMonthIndex % 12) + 12) % 12;
  const lastDay = new Date(year, month + 1, 0).getDate();
  const day = Math.min(anchorDay || source.getDate(), lastDay);
  return new Date(year, month, day, 12, 0, 0, 0);
}

export function computeNextDueDate(dueDate, recurrence, anchorDay) {
  const base = atNoon(dueDate);
  const day = anchorDay || base.getDate();

  switch (recurrence) {
    case 'weekly':
      return atNoon(new Date(base.getFullYear(), base.getMonth(), base.getDate() + 7));
    case 'monthly':
      return addMonthsClamped(base, 1, day);
    case 'quarterly':
      return addMonthsClamped(base, 3, day);
    case 'yearly':
      return addMonthsClamped(base, 12, day);
    default:
      return null;
  }
}

export function newSeriesId() {
  return randomUUID();
}

/**
 * Reminder labels for unpaid bills only.
 * Paid bills never get overdue/due labels.
 */
export function getReminderInfo(dueDate, status, today = startOfToday()) {
  if (status === 'paid') {
    return { reminderLabel: null, reminderKind: null, daysUntilDue: null };
  }

  const due = startOfToday(new Date(dueDate));
  const msPerDay = 24 * 60 * 60 * 1000;
  const daysUntilDue = Math.round((due - today) / msPerDay);

  if (daysUntilDue < 0) {
    const days = Math.abs(daysUntilDue);
    return {
      reminderLabel: days === 1 ? 'OVERDUE · 1 day' : `OVERDUE · ${days} days`,
      reminderKind: 'overdue',
      daysUntilDue,
    };
  }
  if (daysUntilDue === 0) {
    return { reminderLabel: 'Due Today', reminderKind: 'due-today', daysUntilDue };
  }
  if (daysUntilDue === 1) {
    return { reminderLabel: 'Due Tomorrow', reminderKind: 'due-tomorrow', daysUntilDue };
  }
  if (daysUntilDue === 2) {
    return { reminderLabel: 'Due in 2 Days', reminderKind: 'upcoming', daysUntilDue };
  }
  if (daysUntilDue === 3) {
    return { reminderLabel: 'Due in 3 Days', reminderKind: 'due-in-3', daysUntilDue };
  }
  if (daysUntilDue <= 7) {
    return { reminderLabel: `Due in ${daysUntilDue} Days`, reminderKind: 'upcoming', daysUntilDue };
  }

  return { reminderLabel: null, reminderKind: null, daysUntilDue };
}

export function isReminderWorthy(reminderKind) {
  return Boolean(
    reminderKind &&
      ['overdue', 'due-today', 'due-tomorrow', 'due-in-3', 'upcoming'].includes(reminderKind)
  );
}
