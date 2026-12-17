import { formatCurrency, formatDate } from '../constants';
import EmptyState from './EmptyState';

const COPY = {
  monthly: {
    title: 'This month’s expenses',
    note: 'Every bill due in the current calendar month.',
  },
  paid: {
    title: 'Paid bills',
    note: 'Bills that have been cleared.',
  },
  pending: {
    title: 'Pending bills',
    note: 'Unpaid bills that are due today or later.',
  },
  overdue: {
    title: 'Overdue bills',
    note: 'Unpaid bills that are past their due date.',
  },
  upcoming: {
    title: 'Upcoming bills',
    note: 'Unpaid bills due within the next 7 days.',
  },
};

function statusClass(status) {
  if (status === 'paid') return 'bill-badge bill-badge-paid';
  if (status === 'overdue') return 'bill-badge bill-badge-overdue';
  if (status === 'pending') return 'bill-badge bill-badge-pending';
  return 'bill-badge';
}

export default function DashboardFocusList({ focus, bills = [] }) {
  const copy = COPY[focus];
  if (!copy) return null;

  const total = bills.reduce((sum, bill) => sum + Number(bill.amount || 0), 0);

  return (
    <section className="panel dashboard-focus" aria-live="polite">
      <div className="panel-head">
        <div>
          <h2>{copy.title}</h2>
          <p className="panel-sub">{copy.note}</p>
        </div>
        <p className="dashboard-focus-total">
          {bills.length} {bills.length === 1 ? 'bill' : 'bills'} · {formatCurrency(total)}
        </p>
      </div>

      {bills.length === 0 ? (
        <EmptyState compact title="Nothing in this group" message="No bills match this total right now." />
      ) : (
        <ul className="dashboard-focus-list">
          {bills.map((bill) => (
            <li key={bill._id} className="dashboard-focus-row">
              <div className="dashboard-focus-main">
                <p className="feed-title">{bill.title}</p>
                <p className="feed-meta">
                  {bill.category} · Due {formatDate(bill.dueDate)}
                </p>
              </div>
              <span className={statusClass(bill.displayStatus)}>{bill.displayStatus}</span>
              <strong className="feed-amount">{formatCurrency(bill.amount)}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
