import { formatCurrency, formatDate } from '../constants';
import EmptyState from './EmptyState';
import LoadingBlock from './LoadingBlock';

export default function UpcomingPayments({ items = [], loading, onMarkPaid, payingId }) {
  return (
    <section className="panel side-panel">
      <div className="panel-head">
        <div>
          <h2>Upcoming payments</h2>
          <p className="panel-sub">Due within the next 7 days</p>
        </div>
      </div>

      {loading ? (
        <LoadingBlock label="Loading upcoming bills…" rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          compact
          title="No upcoming payments"
          message="Nothing due in the next week — nice breathing room."
        />
      ) : (
        <ul className="feed-list">
          {items.map((bill) => (
            <li
              key={bill._id}
              className={`feed-item ${bill.isUpcoming || bill.reminderKind === 'due-today' ? 'feed-upcoming' : ''}`}
            >
              <span className="reminder-dot dot-upcoming" aria-hidden />
              <div>
                <p className="feed-title">
                  {bill.title}
                  {bill.reminderLabel && (
                    <span className="chip chip-pending chip-inline">{bill.reminderLabel}</span>
                  )}
                </p>
                <p className="feed-meta">
                  Due {formatDate(bill.dueDate)} · {bill.category}
                </p>
              </div>
              <div className="feed-side">
                <strong className="feed-amount">{formatCurrency(bill.amount)}</strong>
                {onMarkPaid && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onMarkPaid(bill._id)}
                    disabled={payingId === bill._id}
                  >
                    {payingId === bill._id ? '…' : 'Pay'}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
