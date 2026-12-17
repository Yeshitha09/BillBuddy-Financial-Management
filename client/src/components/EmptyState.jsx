export default function EmptyState({
  title = 'Nothing here yet',
  message = 'When you add data, it will show up in this space.',
  actionLabel,
  onAction,
  compact = false,
}) {
  return (
    <div className={`empty-state ${compact ? 'is-compact' : ''}`} role="status">
      <div className="empty-state-icon" aria-hidden>
        <span />
        <span />
        <span />
      </div>
      <p className="empty-state-title">{title}</p>
      <p className="muted">{message}</p>
      {actionLabel && onAction && (
        <button type="button" className="btn btn-primary btn-sm" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
