/**
 * Compact KPI strip for the All Bills page.
 * Counts are derived from live bill records (not hardcoded).
 * Each card filters the bill list to that status.
 */
export default function BillsPageSummary({
  bills = [],
  loading = false,
  activeStatus = '',
  onSelect,
}) {
  const total = bills.length;
  const paid = bills.filter((bill) => bill.displayStatus === 'paid').length;
  const pending = bills.filter((bill) => bill.displayStatus === 'pending').length;
  const overdue = bills.filter((bill) => bill.displayStatus === 'overdue').length;

  const cards = [
    { key: 'total', status: '', label: 'Total Bills', value: total, icon: '☰', tone: 'brand' },
    { key: 'paid', status: 'paid', label: 'Paid Bills', value: paid, icon: '✓', tone: 'ok' },
    { key: 'pending', status: 'pending', label: 'Pending Bills', value: pending, icon: '◷', tone: 'warn' },
    { key: 'overdue', status: 'overdue', label: 'Overdue Bills', value: overdue, icon: '!', tone: 'danger' },
  ];

  return (
    <section className="bills-summary" aria-label="Bills summary">
      {cards.map((card) => {
        const selected = activeStatus === card.status;
        return (
          <button
            key={card.key}
            type="button"
            className={`bills-summary-card bills-summary-${card.tone} ${selected ? 'is-active' : ''} ${loading ? 'is-loading' : ''}`}
            aria-pressed={selected}
            onClick={() => onSelect?.(card.status)}
          >
            <span className="bills-summary-icon" aria-hidden>
              {card.icon}
            </span>
            <div className="bills-summary-copy">
              <p className="bills-summary-label">{card.label}</p>
              {loading ? (
                <div className="skeleton-row skeleton-value" />
              ) : (
                <p className="bills-summary-value">{card.value}</p>
              )}
            </div>
          </button>
        );
      })}
    </section>
  );
}
