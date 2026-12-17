import { startOfToday } from './recurrence.js';

export const ANALYTICS_RANGES = ['1m', '3m', '6m', '12m', 'custom'];

const RANGE_LABELS = {
  '1m': '1 month',
  '3m': '3 months',
  '6m': '6 months',
  '12m': '12 months',
};

function parseCalendarDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}

function formatRangeLabel(start, end) {
  const format = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  return `${format.format(start)} – ${format.format(end)}`;
}

/** Turn YYYY-MM-DD query values into an inclusive local-day window. */
export function parseCustomRange(fromValue, toValue) {
  const start = parseCalendarDay(fromValue);
  const endDay = parseCalendarDay(toValue);
  if (!start || !endDay) {
    return { ok: false, message: 'Choose both a start date and an end date.' };
  }
  if (start > endDay) {
    return { ok: false, message: 'The start date must be on or before the end date.' };
  }
  const months =
    (endDay.getFullYear() - start.getFullYear()) * 12 + (endDay.getMonth() - start.getMonth()) + 1;
  if (months > 120) {
    return { ok: false, message: 'Choose a range of 10 years or less.' };
  }
  const end = new Date(endDay.getFullYear(), endDay.getMonth(), endDay.getDate(), 23, 59, 59, 999);
  return { ok: true, bounds: { start, end } };
}

function startOfMonth(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function endOfMonth(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
}

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function monthLabel(date) {
  return date.toLocaleString('en-IN', { month: 'short', year: '2-digit' });
}

function monthKey(date) {
  return `${date.getFullYear()}-${date.getMonth() + 1}`;
}

function inRange(dateValue, start, end) {
  if (!dateValue) return false;
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return false;
  if (start && date < start) return false;
  if (end && date > end) return false;
  return true;
}

/** Resolve analytics window from range key. */
export function resolveAnalyticsWindow(range = '6m', today = startOfToday(), bounds = null) {
  if (range === 'custom' && bounds?.start && bounds?.end) {
    const start = new Date(bounds.start);
    const end = new Date(bounds.end);
    const months =
      (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth()) + 1;
    return {
      range: 'custom',
      start,
      end,
      months,
      today,
      label: formatRangeLabel(start, end),
    };
  }

  const end = endOfMonth(today);
  let start = null;
  let months = 6;

  switch (range) {
    case '1m':
      months = 1;
      start = startOfMonth(today);
      break;
    case '3m':
      months = 3;
      start = startOfMonth(new Date(today.getFullYear(), today.getMonth() - 2, 1));
      break;
    case '12m':
      months = 12;
      start = startOfMonth(new Date(today.getFullYear(), today.getMonth() - 11, 1));
      break;
    case '6m':
    default:
      months = 6;
      start = startOfMonth(new Date(today.getFullYear(), today.getMonth() - 5, 1));
      break;
  }

  return { range: ANALYTICS_RANGES.includes(range) ? range : '6m', start, end, months, today };
}

function spentInCalendarMonth(bills, monthDate) {
  const start = startOfMonth(monthDate);
  const end = endOfMonth(monthDate);
  return bills
    .filter((b) => b.status === 'paid')
    .filter((b) => {
      const paidOn = b.paidAt || b.dueDate;
      return inRange(paidOn, start, end);
    })
    .reduce((sum, b) => sum + b.amount, 0);
}

/**
 * Build analytics payload from enriched bill documents.
 * Charts use dueDate within the selected window; month KPIs use calendar months.
 */
export function buildAnalytics(enrichedBills, range = '6m', bounds = null) {
  const window = resolveAnalyticsWindow(range, startOfToday(), bounds);
  const { start, end, months, today } = window;

  const inWindow = enrichedBills.filter((b) => inRange(b.dueDate, start, end));

  const paidInWindow = inWindow.filter((b) => b.status === 'paid');
  const unpaidInWindow = inWindow.filter((b) => b.status !== 'paid');

  const paidTotal = roundMoney(paidInWindow.reduce((s, b) => s + b.amount, 0));
  const unpaidTotal = roundMoney(unpaidInWindow.reduce((s, b) => s + b.amount, 0));

  const outstandingTotal = roundMoney(
    enrichedBills.filter((b) => b.status !== 'paid').reduce((s, b) => s + b.amount, 0)
  );

  const thisMonthSpent = roundMoney(spentInCalendarMonth(enrichedBills, today));
  const prevMonthDate = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const previousMonthSpent = roundMoney(spentInCalendarMonth(enrichedBills, prevMonthDate));

  const absoluteChange = roundMoney(thisMonthSpent - previousMonthSpent);
  let percentChange = null;
  if (previousMonthSpent > 0) {
    percentChange = roundMoney((absoluteChange / previousMonthSpent) * 100);
  } else if (thisMonthSpent > 0) {
    percentChange = 100;
  } else {
    percentChange = 0;
  }

  const categoryMap = new Map();
  for (const bill of inWindow) {
    const current = categoryMap.get(bill.category) || { category: bill.category, total: 0, count: 0 };
    current.total += bill.amount;
    current.count += 1;
    categoryMap.set(bill.category, current);
  }

  const byCategory = [...categoryMap.values()]
    .map((item) => ({
      category: item.category,
      total: roundMoney(item.total),
      count: item.count,
    }))
    .sort((a, b) => b.total - a.total);

  const highestCategory = byCategory[0]
    ? { category: byCategory[0].category, total: byCategory[0].total, count: byCategory[0].count }
    : null;

  // Monthly bars / trend — every month that overlaps the window (zeros allowed)
  const firstMonth = startOfMonth(start || new Date(today.getFullYear(), today.getMonth() - (months - 1), 1));
  const lastMonth = startOfMonth(end || today);
  const monthCursors = [];
  const monthWalker = new Date(firstMonth);
  while (monthWalker <= lastMonth && monthCursors.length < 120) {
    monthCursors.push(new Date(monthWalker));
    monthWalker.setMonth(monthWalker.getMonth() + 1);
  }
  const shownMonths = monthCursors.length > 36 ? monthCursors.slice(-36) : monthCursors;

  const monthlyTrend = [];
  const spendingTrend = [];

  for (const monthDate of shownMonths) {
    const mStart = startOfMonth(monthDate);
    const mEnd = endOfMonth(monthDate);
    const sliceStart = start && start > mStart ? start : mStart;
    const sliceEnd = end && end < mEnd ? end : mEnd;
    if (sliceStart > sliceEnd) continue;

    const monthBills = enrichedBills.filter((b) => inRange(b.dueDate, sliceStart, sliceEnd));
    const total = roundMoney(monthBills.reduce((s, b) => s + b.amount, 0));
    const paid = roundMoney(
      monthBills.filter((b) => b.status === 'paid').reduce((s, b) => s + b.amount, 0)
    );
    const unpaid = roundMoney(
      monthBills.filter((b) => b.status !== 'paid').reduce((s, b) => s + b.amount, 0)
    );
    const spent = roundMoney(
      enrichedBills
        .filter((b) => b.status === 'paid')
        .filter((b) => inRange(b.paidAt || b.dueDate, sliceStart, sliceEnd))
        .reduce((s, b) => s + b.amount, 0)
    );

    const point = {
      month: monthLabel(monthDate),
      key: monthKey(monthDate),
      total,
      paid,
      unpaid,
      spent,
    };

    monthlyTrend.push(point);
    spendingTrend.push({
      month: point.month,
      key: point.key,
      spent,
      total,
    });
  }

  const paidVsUnpaid = [
    { name: 'Paid', value: paidTotal, count: paidInWindow.length },
    { name: 'Unpaid', value: unpaidTotal, count: unpaidInWindow.length },
  ];

  const hasData = inWindow.length > 0 || thisMonthSpent > 0 || outstandingTotal > 0;

  return {
    range: window.range,
    rangeLabel: window.label || RANGE_LABELS[window.range] || '6 months',
    hasData,
    billCount: inWindow.length,
    spentThisMonth: thisMonthSpent,
    previousMonthSpent,
    monthOverMonth: {
      absolute: absoluteChange,
      percent: percentChange,
      direction: absoluteChange > 0 ? 'up' : absoluteChange < 0 ? 'down' : 'flat',
      thisMonthLabel: monthLabel(today),
      previousMonthLabel: monthLabel(prevMonthDate),
    },
    outstandingTotal,
    highestCategory,
    monthlyTrend,
    spendingTrend,
    byCategory,
    paidVsUnpaid,
    paidTotal,
    unpaidTotal,
  };
}
