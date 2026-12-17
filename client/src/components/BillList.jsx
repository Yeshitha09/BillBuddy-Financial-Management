import {
  CATEGORIES,
  STATUS_FILTERS,
  formatCurrency,
  formatDate,
  recurrenceLabel,
} from '../constants';
import EmptyState from './EmptyState';
import LoadingBlock from './LoadingBlock';

function PayChoice({ bill, onMarkPaid, onMarkUnpaid, payingId }) {
  const busy = payingId === bill._id;
  const paid = bill.status === 'paid';

  return (
    <div className="pay-choice" role="group" aria-label={`Payment status for ${bill.title}`}>
      <button
        type="button"
        className={paid ? 'is-selected' : ''}
        aria-pressed={paid}
        disabled={busy || paid}
        onClick={() => onMarkPaid(bill._id)}
      >
        {busy && !paid ? '…' : 'Paid'}
      </button>
      <button
        type="button"
        className={!paid ? 'is-selected is-unpaid' : ''}
        aria-pressed={!paid}
        disabled={busy || !paid}
        onClick={() => onMarkUnpaid(bill._id)}
      >
        {busy && paid ? '…' : 'Unpaid'}
      </button>
    </div>
  );
}

function statusBadgeClass(status) {
  if (status === 'paid') return 'bill-badge bill-badge-paid';
  if (status === 'overdue') return 'bill-badge bill-badge-overdue';
  if (status === 'pending') return 'bill-badge bill-badge-pending';
  return 'bill-badge';
}

export default function BillList({
  bills,
  loading,
  filterCategory,
  filterStatus,
  onFilterCategoryChange,
  onFilterStatusChange,
  onEdit,
  onAskDelete,
  onMarkPaid,
  onMarkUnpaid,
  deletingId,
  payingId,
  categories = CATEGORIES,
}) {
  const categoryOptions = categories.map((item) => (typeof item === 'string' ? item : item.name));
  return (
    <section className="panel bills-list-panel">
      <div className="bills-toolbar">
        <div className="bills-toolbar-copy">
          <h2>Bills</h2>
          <p className="bills-toolbar-meta">
            {loading ? 'Loading…' : `${bills.length} shown`}
          </p>
        </div>
        <div className="bills-filters" role="group" aria-label="Filter bills">
          <label className="bills-filter">
            <span className="sr-only">Category</span>
            <select
              value={filterCategory}
              onChange={(e) => onFilterCategoryChange(e.target.value)}
              aria-label="Filter by category"
            >
              <option value="">All categories</option>
              {categoryOptions.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>
          <label className="bills-filter">
            <span className="sr-only">Status</span>
            <select
              value={filterStatus}
              onChange={(e) => onFilterStatusChange(e.target.value)}
              aria-label="Filter by payment status"
            >
              {STATUS_FILTERS.map((option) => (
                <option key={option.value || 'all'} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {loading ? (
        <LoadingBlock label="Loading bills…" rows={5} />
      ) : bills.length === 0 ? (
        <EmptyState
          compact
          title="No bills here"
          message="Add a new bill, clear filters, or adjust your search."
        />
      ) : (
        <>
          <div className="bills-table-wrap">
            <table className="bills-table">
              <thead>
                <tr>
                  <th scope="col">Bill</th>
                  <th scope="col">Category</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Due date</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="bills-col-actions">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {bills.map((bill) => (
                  <tr
                    key={bill._id}
                    className={
                      bill.displayStatus === 'overdue'
                        ? 'is-overdue'
                        : bill.displayStatus === 'paid'
                          ? 'is-paid'
                          : ''
                    }
                  >
                    <td className="bills-col-name">
                      <div className="bills-name-cell">
                        <span className="bills-name" title={bill.title}>
                          {bill.title}
                        </span>
                        <span className="bills-name-meta">
                          {bill.recurrence && bill.recurrence !== 'none' && (
                            <span className="bill-badge bill-badge-muted">
                              {recurrenceLabel(bill.recurrence)}
                            </span>
                          )}
                          {bill.reminderLabel && (
                            <span
                              className={`bill-badge ${
                                bill.reminderKind === 'overdue'
                                  ? 'bill-badge-overdue'
                                  : 'bill-badge-pending'
                              }`}
                            >
                              {bill.reminderLabel}
                            </span>
                          )}
                          {bill.note ? (
                            <span className="bills-note" title={bill.note}>
                              {bill.note}
                            </span>
                          ) : null}
                        </span>
                      </div>
                    </td>
                    <td className="bills-col-category">
                      <span className="bills-category">{bill.category}</span>
                    </td>
                    <td className="bills-col-amount">
                      <span className="bills-amount">{formatCurrency(bill.amount)}</span>
                    </td>
                    <td className="bills-col-due">
                      <span className="bills-due">{formatDate(bill.dueDate)}</span>
                      {bill.status === 'paid' && bill.paidAt ? (
                        <span className="bills-paid-on">Paid {formatDate(bill.paidAt)}</span>
                      ) : null}
                    </td>
                    <td className="bills-col-status">
                      <span className={statusBadgeClass(bill.displayStatus)}>
                        {bill.displayStatus}
                      </span>
                    </td>
                    <td className="bills-col-actions">
                      <div className="bills-row-actions">
                        <PayChoice
                          bill={bill}
                          onMarkPaid={onMarkPaid}
                          onMarkUnpaid={onMarkUnpaid}
                          payingId={payingId}
                        />
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => onEdit(bill)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm btn-danger-text"
                          onClick={() => onAskDelete(bill._id)}
                          disabled={deletingId === bill._id}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="bills-card-list">
            {bills.map((bill) => (
              <li
                key={bill._id}
                className={`bills-card ${
                  bill.displayStatus === 'overdue'
                    ? 'is-overdue'
                    : bill.displayStatus === 'paid'
                      ? 'is-paid'
                      : ''
                }`}
              >
                <div className="bills-card-top">
                  <div className="bills-name-cell">
                    <span className="bills-name" title={bill.title}>
                      {bill.title}
                    </span>
                    <span className="bills-category">{bill.category}</span>
                  </div>
                  <span className="bills-amount">{formatCurrency(bill.amount)}</span>
                </div>
                <div className="bills-card-meta">
                  <span>Due {formatDate(bill.dueDate)}</span>
                  <span className={statusBadgeClass(bill.displayStatus)}>
                    {bill.displayStatus}
                  </span>
                </div>
                <div className="bills-row-actions">
                  <PayChoice
                    bill={bill}
                    onMarkPaid={onMarkPaid}
                    onMarkUnpaid={onMarkUnpaid}
                    payingId={payingId}
                  />
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => onEdit(bill)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-danger-text"
                    onClick={() => onAskDelete(bill._id)}
                    disabled={deletingId === bill._id}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
