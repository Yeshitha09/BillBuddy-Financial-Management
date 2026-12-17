import { buildAnalytics } from '../utils/analytics.js';

function assert(condition, message) {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`OK: ${message}`);
}

const today = new Date();
today.setHours(12, 0, 0, 0);

function daysFromNow(days) {
  const d = new Date(today);
  d.setDate(d.getDate() + days);
  return d;
}

const bills = [
  {
    title: 'Rent',
    amount: 10000,
    category: 'Rent',
    dueDate: daysFromNow(0),
    status: 'pending',
    displayStatus: 'pending',
  },
  {
    title: 'WiFi',
    amount: 1000,
    category: 'Internet',
    dueDate: daysFromNow(-2),
    status: 'paid',
    paidAt: daysFromNow(-1),
    displayStatus: 'paid',
  },
  {
    title: 'Old EMI',
    amount: 5000,
    category: 'Loan',
    dueDate: new Date(today.getFullYear(), today.getMonth() - 1, 10),
    status: 'paid',
    paidAt: new Date(today.getFullYear(), today.getMonth() - 1, 9),
    displayStatus: 'paid',
  },
];

const data = buildAnalytics(bills, '6m');
assert(data.spentThisMonth === 1000, 'spent this month uses paidAt');
assert(data.previousMonthSpent === 5000, 'previous month paid spend');
assert(data.outstandingTotal === 10000, 'outstanding is unpaid only');
assert(data.highestCategory.category === 'Rent', 'highest category in range');
assert(data.paidVsUnpaid.find((x) => x.name === 'Paid').value === 6000, 'paid vs unpaid paid total');
assert(data.monthOverMonth.direction === 'down', 'MoM down when spent less than last month');
assert(data.monthlyTrend.length === 6, '6m trend length');

const oneMonth = buildAnalytics(bills, '1m');
assert(oneMonth.monthlyTrend.length === 1, '1m trend length');
assert(oneMonth.rangeLabel === '1 month', '1m label');
assert(buildAnalytics(bills, '12m').monthlyTrend.length === 12, '12m trend length');
assert(buildAnalytics(bills, '3m').monthlyTrend.length === 3, '3m trend length');

const custom = buildAnalytics(bills, 'custom', {
  start: new Date(today.getFullYear(), today.getMonth(), today.getDate()),
  end: new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999),
});
assert(custom.range === 'custom', 'custom range key');
assert(custom.monthlyTrend.length === 1, 'custom range is one month');
assert(custom.billCount === 1, 'custom day keeps only the bill due that day');

const empty = buildAnalytics([], '3m');
assert(empty.hasData === false, 'empty state flag when no bills');
assert(empty.highestCategory === null, 'no highest category when empty');

console.log('\nAll analytics checks passed.');
