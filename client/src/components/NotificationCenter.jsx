const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'payments', label: 'Payments' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'system', label: 'Updates' },
  { id: 'history', label: 'History' },
];

function formatWhen(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

const KIND_LABEL = {
  overdue: 'Overdue',
  payment: 'Payment',
  upcoming: 'Upcoming',
  due_today: 'Due today',
  subscription: 'Subscription',
  system: 'Update',
};

export function NotificationDetail({ item, onOpenBill }) {
  if (!item) {
    return (
      <section className="panel notice-detail">
        <h2>Notification</h2>
        <p className="muted">This reminder is no longer available.</p>
      </section>
    );
  }

  return (
    <article className="panel notice-detail">
      <p className="eyebrow">{KIND_LABEL[item.kind] || 'Reminder'}</p>
      <h2>{item.title}</h2>
      <p>{item.body}</p>
      <p className="muted">{formatWhen(item.createdAt)}</p>
      {item.billId ? (
        <button type="button" className="btn btn-primary" onClick={onOpenBill}>
          View bill
        </button>
      ) : null}
    </article>
  );
}

function glyph(kind) {
  if (kind === 'overdue') return '!';
  if (kind === 'payment') return '✓';
  if (kind === 'subscription') return '↻';
  if (kind === 'system') return '•';
  if (kind === 'due_today') return '◉';
  return '◷';
}

export default function NotificationCenter({
  items = [],
  filter,
  unreadCount = 0,
  onFilter,
  onOpen,
  onClear,
  onMarkAllRead,
  onClearAll,
}) {
  return (
    <div className="notice-panel" role="dialog" aria-label="Notifications">
      <header className="notice-head">
        <div>
          <strong>Notifications</strong>
          <p className="muted">{unreadCount} unread</p>
        </div>
        <div className="notice-head-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onMarkAllRead}>
            Mark all read
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClearAll}>
            Clear all
          </button>
        </div>
      </header>

      <div className="notice-filters" role="tablist" aria-label="Notification filters">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={filter === item.id}
            className={`notice-filter ${filter === item.id ? 'is-selected' : ''}`}
            onClick={() => onFilter(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="notice-empty">
          <p className="feed-title">{filter === 'history' ? 'No history yet' : 'You’re all caught up'}</p>
          <p className="muted">
            {filter === 'history'
              ? 'Cleared reminders stay here.'
              : 'Reminders appear here from your bills’ due dates.'}
          </p>
        </div>
      ) : (
        <ul className="notice-list">
          {items.map((item) => (
            <li key={item.id} className={`notice-card is-${item.kind} ${item.read ? '' : 'is-unread'}`}>
              <button type="button" className="notice-open" onClick={() => onOpen(item)}>
                <span className={`notice-icon is-${item.kind}`} aria-hidden>
                  {glyph(item.kind)}
                </span>
                <span className="notice-copy">
                  <span className="notice-title">{item.title}</span>
                  <span className="notice-body">{item.body}</span>
                  <span className="notice-time">{formatWhen(item.createdAt)}</span>
                </span>
              </button>
              {filter !== 'history' && (
                <button
                  type="button"
                  className="notice-dismiss"
                  aria-label={`Clear ${item.title}`}
                  onClick={() => onClear(item.id)}
                >
                  ×
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
