/**
 * Quick scenario checks for recurrence + reminders (no DB required).
 */
import {
  addMonthsClamped,
  calendarDayKey,
  computeNextDueDate,
  getReminderInfo,
  startOfToday,
} from '../utils/recurrence.js';

function assert(condition, message) {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`OK: ${message}`);
}

const jan31 = new Date(2026, 0, 31, 12, 0, 0, 0);
const feb = addMonthsClamped(jan31, 1, 31);
assert(feb.getMonth() === 1 && feb.getDate() === 28, 'Jan 31 monthly → Feb 28 (2026 non-leap)');

const mar = addMonthsClamped(feb, 1, 31);
assert(mar.getMonth() === 2 && mar.getDate() === 31, 'Feb 28 + anchor 31 → Mar 31');

const nextFromJan = computeNextDueDate(jan31, 'monthly', 31);
assert(calendarDayKey(nextFromJan) === '2026-02-28', 'computeNextDueDate monthly month-end');

const weekly = computeNextDueDate(new Date(2026, 2, 16, 12), 'weekly', 16);
assert(calendarDayKey(weekly) === '2026-03-23', 'weekly +7 days');

const quarterly = computeNextDueDate(new Date(2026, 0, 31, 12), 'quarterly', 31);
assert(calendarDayKey(quarterly) === '2026-04-30', 'quarterly Jan 31 → Apr 30');

const yearly = computeNextDueDate(new Date(2024, 1, 29, 12), 'yearly', 29);
assert(calendarDayKey(yearly) === '2025-02-28', 'yearly Feb 29 → Feb 28 next year');

const oneTime = computeNextDueDate(jan31, 'none', 31);
assert(oneTime === null, 'one-time has no next cycle');

const today = startOfToday(new Date(2026, 2, 16));
assert(getReminderInfo(new Date(2026, 2, 16), 'pending', today).reminderLabel === 'Due Today', 'Due Today');
assert(getReminderInfo(new Date(2026, 2, 17), 'pending', today).reminderLabel === 'Due Tomorrow', 'Due Tomorrow');
assert(getReminderInfo(new Date(2026, 2, 19), 'pending', today).reminderLabel === 'Due in 3 Days', 'Due in 3 Days');
assert(getReminderInfo(new Date(2026, 2, 10), 'pending', today).reminderLabel === 'OVERDUE · 6 days', 'Overdue');
assert(getReminderInfo(new Date(2026, 2, 10), 'paid', today).reminderLabel === null, 'paid never overdue label');
assert(getReminderInfo(new Date(2026, 2, 10), 'paid', today).reminderKind === null, 'paid never auto-overdue status');

console.log('\nAll recurrence / reminder scenario checks passed.');
