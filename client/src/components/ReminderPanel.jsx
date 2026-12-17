import { formatCurrency, formatDate } from '../constants';
import EmptyState from './EmptyState';
import LoadingBlock from './LoadingBlock';

export default function ReminderPanel({
  reminders = [],
  loading,
  onMarkPaid,
  payingId,
  open,
  onToggle,
}) {
  const overdue = reminders.filter((r) => r.reminderKind === 'overdue').length;
  const upcoming = reminders.length - overdue;

  return (
    <section className="panel reminder-panel">
      <div className="panel-head">
        <div>
          <h2>Smart reminders</h2>
          <p className="panel-sub">
            {loading
              ? 'Checking due dates…'
              : reminders.length === 0
                ? 'No urgent reminders right now'
                : `${reminders.length} alert${reminders.length === 1 ? '' : 's'} · ${overdue} overdue · ${upcoming} upcoming`}
          </p>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onToggle}>
          {open ? 'Hide' : 'Show'}
          {!loading && reminders.length > 0 && (
            <span className={`notif-badge ${overdue > 0 ? 'is-overdue' : 'is-upcoming'}`}>
              {reminders.length}
            </span>
          )}
        </button>
      </div>

      {open && (
        <>
          {loading ? (
            <LoadingBlock label="Loading reminders…" rows={3} />
          ) : reminders.length === 0 ? (
            <EmptyState
              compact
              title="You’re all caught up"
              message="Nothing due in the next 3 days. New reminders will show here automatically."
            />
          ) : (
            <ul className="reminder-list">
              {reminders.map((item) => (
                <li
                  key={item._id}
                  className={`reminder-item is-${item.reminderKind === 'overdue' ? 'overdue' : 'upcoming'}`}
                >
                  <span
                    className={`reminder-dot ${item.reminderKind === 'overdue' ? 'dot-overdue' : 'dot-upcoming'}`}
                    aria-hidden
                  />
                  <div className="reminder-body">
                    <div className="reminder-title-line">
                      <strong>{item.title}</strong>
                      <span
                        className={`chip ${item.reminderKind === 'overdue' ? 'chip-overdue' : 'chip-pending'}`}
                      >
                        {item.reminderLabel}
                      </span>
                    </div>
                    <p className="reminder-meta">
                      {formatCurrency(item.amount)} · Due {formatDate(item.dueDate)} · {item.category}
                    </p>
                  </div>
                  {onMarkPaid && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onMarkPaid(item._id)}
                      disabled={payingId === item._id}
                    >
                      {payingId === item._id ? '…' : 'Paid'}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
