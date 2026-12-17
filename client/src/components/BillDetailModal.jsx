import { formatCurrency, formatDate, recurrenceLabel } from '../constants';

export default function BillDetailModal({
  bill,
  open,
  onClose,
  onEdit,
  onMarkPaid,
  onAskDelete,
  payingId,
}) {
  if (!open || !bill) return null;

  const status = bill.displayStatus || bill.status;

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-dialog modal-dialog-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bill-detail-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="detail-head">
          <div>
            <p className="eyebrow">Bill details</p>
            <h3 id="bill-detail-title">{bill.title}</h3>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="detail-chips">
          <span className="chip">{bill.category}</span>
          <span className={`chip chip-${status}`}>{status}</span>
          {bill.reminderLabel && (
            <span className={`chip ${bill.reminderKind === 'overdue' ? 'chip-overdue' : 'chip-pending'}`}>
              {bill.reminderLabel}
            </span>
          )}
          {bill.recurrence && bill.recurrence !== 'none' && (
            <span className="chip chip-recurring">{recurrenceLabel(bill.recurrence)}</span>
          )}
        </div>

        <dl className="detail-grid">
          <div>
            <dt>Amount</dt>
            <dd>{formatCurrency(bill.amount)}</dd>
          </div>
          <div>
            <dt>Due date</dt>
            <dd>{formatDate(bill.dueDate)}</dd>
          </div>
          <div>
            <dt>Paid on</dt>
            <dd>{bill.paidAt ? formatDate(bill.paidAt) : '—'}</dd>
          </div>
          <div>
            <dt>Recurrence</dt>
            <dd>{recurrenceLabel(bill.recurrence || 'none')}</dd>
          </div>
        </dl>

        {bill.note ? (
          <p className="detail-note">
            <strong>Note:</strong> {bill.note}
          </p>
        ) : null}

        {bill.paymentHistory?.length > 0 && (
          <div className="detail-history">
            <h4>Payment history</h4>
            <ul>
              {bill.paymentHistory.map((entry, index) => (
                <li key={entry._id || `${entry.paidAt}-${index}`}>
                  {formatCurrency(entry.amount)} on {formatDate(entry.paidAt)}
                  {entry.dueDate ? ` · was due ${formatDate(entry.dueDate)}` : ''}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="modal-actions">
          {bill.status !== 'paid' && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onMarkPaid(bill._id)}
              disabled={payingId === bill._id}
            >
              {payingId === bill._id ? 'Saving…' : 'Mark as paid'}
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={() => onEdit(bill)}>
            Edit bill
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-danger-text"
            onClick={() => onAskDelete(bill._id)}
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
