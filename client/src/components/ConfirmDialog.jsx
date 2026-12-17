/**
 * Centered modal confirmation dialog.
 * Optional `details` renders a list (e.g. fields being edited).
 */
export default function ConfirmDialog({
  open,
  title,
  billName,
  message,
  details = [],
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary', // primary | danger
  busy = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" role="presentation" onClick={onCancel}>
      <div
        className="modal-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
        onClick={(event) => event.stopPropagation()}
      >
        <h3 id="confirm-dialog-title">{title}</h3>

        {billName && (
          <p className="modal-bill-name">
            Bill: <strong>{billName}</strong>
          </p>
        )}

        <p id="confirm-dialog-message">{message}</p>

        {details.length > 0 && (
          <ul className="modal-details">
            {details.map((item) => (
              <li key={item.label}>
                <span className="modal-detail-label">{item.label}</span>
                <span className="modal-detail-change">
                  {item.from} <span aria-hidden="true">→</span> <strong>{item.to}</strong>
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="modal-actions">
          <button
            type="button"
            className={`btn btn-sm ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'Please wait…' : confirmLabel}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onCancel}
            disabled={busy}
          >
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
