import { useMemo, useState } from 'react';
import { formatCurrency, formatDate, toInputDate } from '../constants';
import { useNavigation } from '../navigation';
import BackButton from './BackButton';
import BillDetailModal from './BillDetailModal';
import BillForm from './BillForm';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function startOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function calendarDayKey(value) {
  return toInputDate(value);
}

function sameDay(a, b) {
  return calendarDayKey(a) === calendarDayKey(b);
}

function buildMonthCells(monthDate, weekStartsOn = 0) {
  const first = startOfMonth(monthDate);
  const startOffset = (first.getDay() - weekStartsOn + 7) % 7;
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = [];

  for (let i = 0; i < startOffset; i += 1) {
    cells.push({ type: 'pad', key: `pad-${i}` });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(first.getFullYear(), first.getMonth(), day, 12, 0, 0, 0);
    cells.push({
      type: 'day',
      key: calendarDayKey(date),
      day,
      date,
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push({ type: 'pad', key: `pad-end-${cells.length}` });
  }

  return cells;
}

function summarizeDay(bills) {
  const counts = { paid: 0, pending: 0, overdue: 0 };
  for (const bill of bills) {
    const status = bill.displayStatus || bill.status;
    if (status === 'paid') counts.paid += 1;
    else if (status === 'overdue') counts.overdue += 1;
    else counts.pending += 1;
  }
  return counts;
}

export default function CalendarView({
  bills = [],
  loading,
  submitting,
  payingId,
  onCreate,
  onUpdate,
  onMarkPaid,
  onAskDelete,
  weekStartsOn = 0,
  categories,
  defaultRecurrence = 'none',
}) {
  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);
  }, []);

  const nav = useNavigation();
  const [cursor, setCursor] = useState(() => startOfMonth(today));
  const [selectedDate, setSelectedDate] = useState(today);
  const [detailBill, setDetailBill] = useState(null);
  const formOpen =
    (nav?.screen.name === 'bill-new' || nav?.screen.name === 'bill-edit') && nav?.screen.parentView === 'calendar';
  const editingBill =
    formOpen && nav?.screen.billId ? bills.find((bill) => String(bill._id) === String(nav.screen.billId)) : null;

  const cells = useMemo(() => buildMonthCells(cursor, weekStartsOn), [cursor, weekStartsOn]);
  const weekdayLabels = useMemo(() => {
    const start = Number(weekStartsOn) === 1 ? 1 : 0;
    return [...WEEKDAYS.slice(start), ...WEEKDAYS.slice(0, start)];
  }, [weekStartsOn]);

  const billsByDay = useMemo(() => {
    const map = new Map();
    for (const bill of bills) {
      const key = calendarDayKey(bill.dueDate);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(bill);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.title.localeCompare(b.title));
    }
    return map;
  }, [bills]);

  const selectedKey = calendarDayKey(selectedDate);
  const selectedBills = billsByDay.get(selectedKey) || [];

  const monthLabel = cursor.toLocaleString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  function goMonth(delta) {
    setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  }

  function handleSelectDay(date) {
    if (formOpen) {
      nav?.requestBack();
      return;
    }
    setSelectedDate(date);
    setDetailBill(null);
  }

  function handleAddForSelected() {
    setDetailBill(null);
    nav?.go({ name: 'bill-new', parentView: 'calendar' });
  }

  function handleOpenBill(bill) {
    setDetailBill(bill);
  }

  function handleEditFromDetail(bill) {
    setDetailBill(null);
    nav?.go({ name: 'bill-edit', billId: bill._id, parentView: 'calendar' });
  }

  async function handleFormSubmit(arg1, arg2) {
    if (editingBill?._id) {
      await onUpdate(arg1, arg2);
      return;
    }
    await onCreate(arg1);
  }

  const formInitial = editingBill?._id ? editingBill : formOpen ? { dueDate: selectedKey } : null;

  return (
    <section className="calendar-page" aria-label="Monthly calendar">
      <div className="calendar-head">
        <div>
          <p className="eyebrow">Schedule</p>
          <h2>Monthly calendar</h2>
          <p className="panel-sub">Due dates from your live bills — click a day to review or add.</p>
        </div>
        <div className="calendar-nav">
          <button type="button" className="btn btn-ghost" onClick={() => goMonth(-1)}>
            ← Previous
          </button>
          <p className="calendar-month-label">{monthLabel}</p>
          <button type="button" className="btn btn-ghost" onClick={() => goMonth(1)}>
            Next →
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setCursor(startOfMonth(today));
              handleSelectDay(today);
            }}
          >
            Today
          </button>
        </div>
      </div>

      <div className="calendar-legend" aria-label="Status legend">
        <span>
          <i className="cal-dot cal-dot-paid" /> Paid
        </span>
        <span>
          <i className="cal-dot cal-dot-pending" /> Pending
        </span>
        <span>
          <i className="cal-dot cal-dot-overdue" /> Overdue
        </span>
      </div>

      <div className="calendar-layout">
        <div className="panel calendar-grid-panel">
          {loading ? (
            <p className="muted">Loading calendar…</p>
          ) : (
            <>
              <div className="calendar-weekdays">
                {weekdayLabels.map((day) => (
                  <div key={day} className="calendar-weekday">
                    {day}
                  </div>
                ))}
              </div>
              <div className="calendar-grid">
                {cells.map((cell) => {
                  if (cell.type === 'pad') {
                    return <div key={cell.key} className="calendar-cell is-pad" />;
                  }

                  const dayBills = billsByDay.get(cell.key) || [];
                  const counts = summarizeDay(dayBills);
                  const isSelected = sameDay(cell.date, selectedDate);
                  const isToday = sameDay(cell.date, today);

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      className={`calendar-cell is-day ${isSelected ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}`}
                      onClick={() => handleSelectDay(cell.date)}
                    >
                      <span className="calendar-day-number">{cell.day}</span>
                      {dayBills.length > 0 && (
                        <span className="calendar-markers" aria-label={`${dayBills.length} bills`}>
                          {counts.overdue > 0 && <i className="cal-dot cal-dot-overdue" />}
                          {counts.pending > 0 && <i className="cal-dot cal-dot-pending" />}
                          {counts.paid > 0 && <i className="cal-dot cal-dot-paid" />}
                        </span>
                      )}
                      {dayBills.length > 0 && (
                        <span className="calendar-count">{dayBills.length}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <aside className="panel calendar-side">
          <div className="panel-head">
            <div>
              <h2>{formatDate(selectedDate)}</h2>
              <p className="panel-sub">
                {selectedBills.length === 0
                  ? 'No bills due on this date'
                  : `${selectedBills.length} bill${selectedBills.length === 1 ? '' : 's'} due`}
              </p>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleAddForSelected}>
              Add bill
            </button>
          </div>

          {formOpen ? (
            <div className="calendar-form-wrap">
              {nav?.screen.name === 'bill-edit' && !editingBill ? (
                <div className="panel">
                  <BackButton onClick={() => nav?.requestBack()} />
                  <p className="muted">{loading ? 'Opening bill…' : 'That bill is no longer available.'}</p>
                </div>
              ) : (
                <BillForm
                  initialValue={formInitial}
                  categories={categories}
                  defaultRecurrence={defaultRecurrence}
                  onSubmit={handleFormSubmit}
                  onCancel={() => nav?.requestBack()}
                  submitting={submitting}
                />
              )}
            </div>
          ) : selectedBills.length === 0 ? (
            <div className="empty">
              <strong>Free day</strong>
              <p className="muted">Use Add bill to schedule something for {formatDate(selectedDate)}.</p>
            </div>
          ) : (
            <ul className="calendar-day-list">
              {selectedBills.map((bill) => {
                const status = bill.displayStatus || bill.status;
                return (
                  <li key={bill._id}>
                    <button
                      type="button"
                      className={`calendar-bill-card is-${status}`}
                      onClick={() => handleOpenBill(bill)}
                    >
                      <span className={`status-indicator indicator-${status === 'overdue' ? 'overdue' : status === 'paid' ? 'paid' : 'upcoming'}`} />
                      <div className="calendar-bill-main">
                        <div className="bill-title-line">
                          <strong>{bill.title}</strong>
                          <span className={`chip chip-${status}`}>{status}</span>
                        </div>
                        <p className="bill-meta">
                          {bill.category}
                          {bill.reminderLabel ? ` · ${bill.reminderLabel}` : ''}
                        </p>
                      </div>
                      <strong className="bill-amount">{formatCurrency(bill.amount)}</strong>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>

      <BillDetailModal
        open={Boolean(detailBill)}
        bill={
          detailBill
            ? bills.find((item) => item._id === detailBill._id) || detailBill
            : null
        }
        onClose={() => setDetailBill(null)}
        onEdit={handleEditFromDetail}
        onMarkPaid={async (id) => {
          await onMarkPaid(id);
          setDetailBill(null);
        }}
        onAskDelete={(id) => {
          setDetailBill(null);
          onAskDelete(id);
        }}
        payingId={payingId}
      />
    </section>
  );
}
