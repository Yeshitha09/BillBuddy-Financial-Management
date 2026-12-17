import { formatCurrency } from '../constants';

/**
 * SaaS-style KPI cards for the financial dashboard.
 * Values come from /api/bills/summary (computed from real bill data).
 */
export default function SummaryCards({ summary, loading, activeKey = '', onSelect, visibleCards }) {
  const items = [
    {
      key: 'monthly',
      label: 'Total Monthly Expenses',
      hint: 'Due this calendar month',
      value: formatCurrency(summary?.monthlyExpenses ?? 0),
      icon: '₹',
      tone: 'brand',
    },
    {
      key: 'paid',
      label: 'Total Paid',
      hint: 'Successfully cleared',
      value: formatCurrency(summary?.paidAmount ?? 0),
      icon: '✓',
      tone: 'ok',
    },
    {
      key: 'pending',
      label: 'Pending Amount',
      hint: 'Due today or later (not overdue)',
      value: formatCurrency(summary?.pendingAmount ?? 0),
      icon: '◷',
      tone: 'warn',
    },
    {
      key: 'overdue',
      label: 'Overdue Amount',
      hint: 'Past due & still unpaid',
      value: formatCurrency(summary?.overdueAmount ?? 0),
      icon: '!',
      tone: 'danger',
    },
    {
      key: 'upcoming',
      label: 'Upcoming Bills',
      hint: 'Due in the next 7 days',
      value: `${summary?.upcomingCount ?? 0} · ${formatCurrency(summary?.upcomingAmount ?? 0)}`,
      icon: '▦',
      tone: 'brand',
    },
  ].filter((item) => visibleCards?.[item.key] !== false);

  if (!items.length) {
    return <p className="muted">Dashboard cards are hidden. Turn them back on in Settings.</p>;
  }

  return (
    <section className="stat-row stat-row-5" aria-label="Dashboard summary">
      {items.map((item) => {
        const selected = activeKey === item.key;
        return (
          <button
            key={item.key}
            type="button"
            className={`stat stat-${item.tone || 'brand'} ${selected ? 'is-active' : ''} ${loading ? 'is-loading' : ''}`}
            aria-pressed={selected}
            onClick={() => onSelect?.(item.key)}
          >
            <div className="stat-top">
              <span className={`stat-icon tone-${item.tone}`} aria-hidden>
                {item.icon}
              </span>
              <p className="stat-label">{item.label}</p>
            </div>
            {loading ? (
              <div className="skeleton-row skeleton-value" />
            ) : (
              <p className="stat-value">{item.value}</p>
            )}
            <p className="stat-hint">{item.hint}</p>
          </button>
        );
      })}
    </section>
  );
}
