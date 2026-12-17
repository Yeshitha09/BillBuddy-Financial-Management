import { formatCurrency, formatDate } from '../constants';
import EmptyState from './EmptyState';
import LoadingBlock from './LoadingBlock';

/**
 * Flattens paymentHistory from all bills into a chronological feed.
 */
export default function PaymentHistory({ bills = [], loading, searchQuery = '' }) {
  const entries = bills
    .flatMap((bill) =>
      (bill.paymentHistory || []).map((payment, index) => ({
        id: `${bill._id}-${payment._id || index}`,
        billId: bill._id,
        title: bill.title,
        category: bill.category,
        amount: payment.amount,
        paidAt: payment.paidAt,
        dueDate: payment.dueDate || bill.dueDate,
        note: payment.note || '',
        recurrence: bill.recurrence,
      }))
    )
    .sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt));

  const query = searchQuery.trim().toLowerCase();
  const filtered = query
    ? entries.filter(
        (item) =>
          item.title.toLowerCase().includes(query) ||
          item.category.toLowerCase().includes(query) ||
          (item.note || '').toLowerCase().includes(query)
      )
    : entries;

  const totalPaid = filtered.reduce((sum, item) => sum + Number(item.amount || 0), 0);

  return (
    <section className="page-section">
      <div className="page-section-head">
        <div>
          <p className="eyebrow">Ledger</p>
          <h2>Payment history</h2>
          <p className="panel-sub">
            Every recorded payment from your bills
            {!loading && filtered.length > 0
              ? ` · ${filtered.length} entries · ${formatCurrency(totalPaid)}`
              : ''}
          </p>
        </div>
      </div>

      <div className="panel history-panel">
        {loading ? (
          <LoadingBlock label="Loading payment history…" rows={5} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={query ? 'No matching payments' : 'No payments recorded yet'}
            message={
              query
                ? 'Try a different search term.'
                : 'Mark a bill as paid and the payment will appear here with its date.'
            }
          />
        ) : (
          <ul className="history-list">
            {filtered.map((item) => (
              <li key={item.id} className="history-row">
                <div className="history-main">
                  <div className="bill-title-line">
                    <h3>{item.title}</h3>
                    <span className="chip">{item.category}</span>
                    <span className="chip chip-paid">Paid</span>
                  </div>
                  <p className="bill-meta">
                    Paid on {formatDate(item.paidAt)}
                    {item.dueDate ? ` · Due was ${formatDate(item.dueDate)}` : ''}
                    {item.note ? ` · ${item.note}` : ''}
                  </p>
                </div>
                <p className="bill-amount history-amount">{formatCurrency(item.amount)}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
