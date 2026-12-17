import { formatCurrency, formatDate } from '../constants';
import EmptyState from './EmptyState';
import LoadingBlock from './LoadingBlock';

export default function RecentTransactions({ items = [], loading }) {
  return (
    <section className="panel side-panel">
      <div className="panel-head">
        <div>
          <h2>Recent transactions</h2>
          <p className="panel-sub">Latest bill activity</p>
        </div>
      </div>

      {loading ? (
        <LoadingBlock label="Loading activity…" rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          compact
          title="No recent activity"
          message="Add or update a bill to see it here."
        />
      ) : (
        <ul className="feed-list">
          {items.map((bill) => (
            <li key={bill._id} className="feed-item">
              <div>
                <p className="feed-title">{bill.title}</p>
                <p className="feed-meta">
                  {bill.category} · {bill.displayStatus} · {formatDate(bill.updatedAt || bill.dueDate)}
                </p>
              </div>
              <strong className="feed-amount">{formatCurrency(bill.amount)}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
