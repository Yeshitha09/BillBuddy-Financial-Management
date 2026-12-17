import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency } from '../constants';
import ChartEmptyState from './ChartEmptyState';
import PaidVsUnpaidChart from './PaidVsUnpaidChart';
import SpendingTrendChart from './SpendingTrendChart';

const RANGE_OPTIONS = [
  { value: '12m', label: '12 months' },
  { value: '6m', label: '6 months' },
  { value: '3m', label: '3 months' },
  { value: '1m', label: '1 month' },
  { value: 'custom', label: 'Custom' },
];

const PIE_COLORS = [
  '#1f4e79',
  '#2f6f9f',
  '#3d8bb8',
  '#5aa3c7',
  '#7bb8d4',
  '#9cc9de',
  '#b45309',
  '#1f7a4c',
];

function formatDelta(analytics) {
  if (!analytics?.monthOverMonth) return '—';
  const { absolute, percent, direction } = analytics.monthOverMonth;
  if (direction === 'flat') return 'Same as last month';
  const arrow = direction === 'up' ? '▲' : '▼';
  const sign = absolute > 0 ? '+' : '';
  return `${arrow} ${sign}${formatCurrency(absolute)} (${sign}${percent}%)`;
}

export default function ExpenseAnalytics({
  analytics,
  loading,
  range,
  customFrom = '',
  customTo = '',
  onRangeChange,
  onCustomApply,
}) {
  const [from, setFrom] = useState(customFrom);
  const [to, setTo] = useState(customTo);
  const [rangeError, setRangeError] = useState('');

  useEffect(() => {
    setFrom(customFrom);
    setTo(customTo);
  }, [customFrom, customTo]);

  function applyCustom(event) {
    event.preventDefault();
    if (!from || !to) {
      setRangeError('Choose a start date and an end date.');
      return;
    }
    if (from > to) {
      setRangeError('The start date must be on or before the end date.');
      return;
    }
    setRangeError('');
    onCustomApply?.(from, to);
  }
  const monthly = analytics?.monthlyTrend || [];
  const categories = (analytics?.byCategory || []).map((item) => ({
    name: item.category,
    value: item.total,
    count: item.count,
  }));
  const hasMonthly = monthly.some((item) => Number(item.total) > 0);
  const hasCategories = categories.some((item) => Number(item.value) > 0);
  const mom = analytics?.monthOverMonth;

  return (
    <section className="analytics-section" aria-label="Expense analytics">
      <div className="analytics-head">
        <div>
          <p className="eyebrow">Insights</p>
          <h2>Expense analytics</h2>
          <p className="panel-sub">
            Live visuals from your bills — updates when you add, edit, pay, or delete.
          </p>
        </div>

        <div className="analytics-filters" role="group" aria-label="Analytics date range">
          {RANGE_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`filter-chip ${range === option.value ? 'is-active' : ''}`}
              onClick={() => onRangeChange(option.value)}
              disabled={loading}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {range === 'custom' && (
        <form className="analytics-custom-range" onSubmit={applyCustom}>
          <label>
            From
            <input
              type="date"
              value={from}
              max={to || undefined}
              onChange={(event) => setFrom(event.target.value)}
              aria-label="Custom range start"
              required
            />
          </label>
          <label>
            To
            <input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(event) => setTo(event.target.value)}
              aria-label="Custom range end"
              required
            />
          </label>
          <button type="submit" className="filter-chip analytics-apply" disabled={loading}>
            Apply
          </button>
          {rangeError && <p className="analytics-range-error">{rangeError}</p>}
        </form>
      )}

      <div className="analytics-kpi-row">
        <article className="analytics-kpi">
          <p className="stat-label">Spent this month</p>
          <p className="stat-value">
            {loading ? '—' : formatCurrency(analytics?.spentThisMonth ?? 0)}
          </p>
          <p className="stat-hint">
            Paid in {mom?.thisMonthLabel || 'this month'}
          </p>
        </article>

        <article className="analytics-kpi">
          <p className="stat-label">Outstanding payments</p>
          <p className="stat-value stat-warn-text">
            {loading ? '—' : formatCurrency(analytics?.outstandingTotal ?? 0)}
          </p>
          <p className="stat-hint">All unpaid bills (pending + overdue)</p>
        </article>

        <article className="analytics-kpi">
          <p className="stat-label">Highest category</p>
          <p className="stat-value analytics-kpi-category">
            {loading
              ? '—'
              : analytics?.highestCategory
                ? analytics.highestCategory.category
                : '—'}
          </p>
          <p className="stat-hint">
            {loading
              ? 'In selected range'
              : analytics?.highestCategory
                ? `${formatCurrency(analytics.highestCategory.total)} in ${analytics.rangeLabel?.toLowerCase() || 'range'}`
                : 'No category spend in range'}
          </p>
        </article>

        <article
          className={`analytics-kpi ${
            mom?.direction === 'up'
              ? 'kpi-up'
              : mom?.direction === 'down'
                ? 'kpi-down'
                : ''
          }`}
        >
          <p className="stat-label">vs previous month</p>
          <p className="stat-value analytics-kpi-delta">
            {loading ? '—' : formatDelta(analytics)}
          </p>
          <p className="stat-hint">
            {loading
              ? 'Month-over-month paid spend'
              : `${formatCurrency(analytics?.previousMonthSpent ?? 0)} last month`}
          </p>
        </article>
      </div>

      {!loading && analytics && !analytics.hasData && (
        <div className="analytics-empty-banner">
          <ChartEmptyState
            title="Your analytics will show up here"
            message="Add a few bills to unlock spending trends, category breakdowns, and month comparisons."
          />
        </div>
      )}

      <div className="analytics-grid">
        <section className="panel chart-panel">
          <div className="panel-head">
            <div>
              <h2>Monthly expenses</h2>
              <p className="panel-sub">
                {analytics?.rangeLabel || 'Selected period'} by due date
              </p>
            </div>
          </div>
          {loading ? (
            <p className="muted">Loading chart…</p>
          ) : !hasMonthly ? (
            <ChartEmptyState message="No monthly expense totals in this range yet." />
          ) : (
            <div className="chart-box">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={monthly} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#d5deea" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fill: '#5a6b82', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#5a6b82', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                  />
                  <Tooltip
                    formatter={(value, name) => [
                      formatCurrency(value),
                      name === 'paid' ? 'Paid' : name === 'unpaid' ? 'Unpaid' : 'Total',
                    ]}
                    contentStyle={{
                      borderRadius: 10,
                      border: '1px solid #c5d0e0',
                      boxShadow: '0 8px 20px rgba(20,32,51,0.08)',
                    }}
                  />
                  <Legend />
                  <Bar dataKey="paid" stackId="a" fill="#1f7a4c" radius={[0, 0, 0, 0]} maxBarSize={42} />
                  <Bar dataKey="unpaid" stackId="a" fill="#b45309" radius={[8, 8, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="panel chart-panel">
          <div className="panel-head">
            <div>
              <h2>Category spending</h2>
              <p className="panel-sub">Share of bill amounts by category</p>
            </div>
          </div>
          {loading ? (
            <p className="muted">Loading chart…</p>
          ) : !hasCategories ? (
            <ChartEmptyState message="No category breakdown for this date range." />
          ) : (
            <div className="chart-box">
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={categories}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={2}
                  >
                    {categories.map((entry, index) => (
                      <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, name, props) => [
                      formatCurrency(value),
                      `${name} · ${props?.payload?.count ?? 0} bills`,
                    ]}
                  />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <PaidVsUnpaidChart data={analytics?.paidVsUnpaid || []} loading={loading} />

        <SpendingTrendChart data={analytics?.spendingTrend || []} loading={loading} />
      </div>
    </section>
  );
}
