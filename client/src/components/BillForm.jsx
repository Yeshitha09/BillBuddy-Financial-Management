import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CATEGORIES,
  RECURRENCE_OPTIONS,
  formatCurrency,
  formatDate,
  recurrenceLabel,
  toInputDate,
} from '../constants';
import { useNavGuard, useNavigation } from '../navigation';
import BackButton from './BackButton';
import ConfirmDialog from './ConfirmDialog';

const emptyForm = {
  title: '',
  amount: '',
  category: 'Utilities',
  dueDate: toInputDate(),
  note: '',
  recurrence: 'none',
  customReminderAt: '',
};

function toInputDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (part) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getEditChanges(original, next) {
  if (!original || !next) return [];

  const changes = [];
  const originalAmount = Number(original.amount);
  const nextAmount = Number(next.amount);
  const originalNote = (original.note || '').trim();
  const nextNote = (next.note || '').trim();
  const originalDue = toInputDate(original.dueDate);
  const nextDue = toInputDate(next.dueDate);
  const originalRecurrence = original.recurrence || 'none';
  const nextRecurrence = next.recurrence || 'none';

  if ((original.title || '').trim() !== next.title) {
    changes.push({
      label: 'Bill name',
      from: original.title || '—',
      to: next.title,
    });
  }

  if (originalAmount !== nextAmount) {
    changes.push({
      label: 'Amount',
      from: formatCurrency(originalAmount),
      to: formatCurrency(nextAmount),
    });
  }

  if (original.category !== next.category) {
    changes.push({
      label: 'Category',
      from: original.category || '—',
      to: next.category,
    });
  }

  if (originalDue !== nextDue) {
    changes.push({
      label: 'Due date',
      from: formatDate(original.dueDate),
      to: formatDate(next.dueDate),
    });
  }

  if (originalRecurrence !== nextRecurrence) {
    changes.push({
      label: 'Recurrence',
      from: recurrenceLabel(originalRecurrence),
      to: recurrenceLabel(nextRecurrence),
    });
  }

  if (originalNote !== nextNote) {
    changes.push({
      label: 'Note',
      from: originalNote || '(empty)',
      to: nextNote || '(empty)',
    });
  }

  if (toInputDateTime(original.customReminderAt) !== (next.customReminderAt || '')) {
    changes.push({
      label: 'Custom reminder',
      from: toInputDateTime(original.customReminderAt) || 'None',
      to: next.customReminderAt || 'None',
    });
  }

  return changes;
}

/**
 * Create or edit a bill.
 * Edit flow asks for confirmation in a centered dialog before saving.
 * Use variant="modal" for the centered All Bills form dialog.
 */
export default function BillForm({
  initialValue,
  onSubmit,
  onCancel,
  submitting,
  variant = 'panel',
  categories = CATEGORIES,
  defaultRecurrence = 'none',
}) {
  const categoryOptions = categories.map((item) =>
    typeof item === 'string' ? { name: item, icon: '' } : item
  );
  const isModal = variant === 'modal';
  const nav = useNavigation();
  const [form, setForm] = useState(emptyForm);
  const [localError, setLocalError] = useState('');
  const [pendingPayload, setPendingPayload] = useState(null);
  const baselineRef = useRef(JSON.stringify(emptyForm));

  const isEdit = Boolean(initialValue?._id);

  const editChanges = useMemo(
    () => getEditChanges(initialValue, pendingPayload),
    [initialValue, pendingPayload]
  );

  useEffect(() => {
    setLocalError('');
    setPendingPayload(null);
    const next = initialValue?._id
      ? {
          title: initialValue.title ?? '',
          amount: String(initialValue.amount ?? ''),
          category: initialValue.category ?? 'Utilities',
          dueDate: toInputDate(initialValue.dueDate),
          note: initialValue.note ?? '',
          recurrence: initialValue.recurrence ?? 'none',
          customReminderAt: toInputDateTime(initialValue.customReminderAt),
        }
      : {
          ...emptyForm,
          dueDate: toInputDate(initialValue?.dueDate),
          title: initialValue?.title ?? '',
          amount: initialValue?.amount != null ? String(initialValue.amount) : '',
          category: initialValue?.category ?? emptyForm.category,
          note: initialValue?.note ?? '',
          recurrence: initialValue?.recurrence ?? defaultRecurrence,
          customReminderAt: toInputDateTime(initialValue?.customReminderAt),
        };
    baselineRef.current = JSON.stringify(next);
    setForm(next);
  }, [initialValue, defaultRecurrence]);

  useNavGuard(JSON.stringify(form) !== baselineRef.current);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function buildPayload() {
    if (!form.title.trim()) {
      setLocalError('Please enter a bill name.');
      return null;
    }
    if (!form.amount || Number(form.amount) <= 0) {
      setLocalError('Amount must be greater than 0.');
      return null;
    }
    if (!form.dueDate) {
      setLocalError('Please choose a due date.');
      return null;
    }

    const payload = {
      title: form.title.trim(),
      amount: Number(form.amount),
      category: form.category,
      dueDate: form.dueDate,
      note: form.note.trim(),
      recurrence: form.recurrence || 'none',
      customReminderAt: form.customReminderAt || null,
    };

    if (isEdit && initialValue.status) {
      payload.status = initialValue.status;
    }

    return payload;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setLocalError('');

    const payload = buildPayload();
    if (!payload) return;

    if (isEdit) {
      const changes = getEditChanges(initialValue, payload);
      if (changes.length === 0) {
        setLocalError('No changes to save. Update a field first.');
        return;
      }
      setPendingPayload(payload);
      return;
    }

    try {
      await onSubmit(payload);
      setForm({ ...emptyForm, dueDate: toInputDate() });
    } catch (err) {
      setLocalError(err.message || 'Could not save bill.');
    }
  }

  async function confirmEdit() {
    if (!pendingPayload || !initialValue?._id) return;
    try {
      await onSubmit(initialValue._id, pendingPayload);
      setPendingPayload(null);
    } catch (err) {
      setLocalError(err.message || 'Could not update bill.');
      setPendingPayload(null);
    }
  }

  const billLabel = initialValue?.title || pendingPayload?.title || 'this bill';

  function handleCancel() {
    setPendingPayload(null);
    if (nav) {
      nav.requestBack();
      return;
    }
    onCancel?.();
  }

  const showCancel =
    typeof onCancel === 'function' && (isModal || isEdit || Boolean(initialValue?.dueDate));

  return (
    <>
      <form
        className={`panel form-panel ${isModal ? 'bill-form-modal-panel' : ''}`}
        onSubmit={handleSubmit}
        noValidate
      >
        <div className="panel-head">
          <div>
            {showCancel && <BackButton onClick={handleCancel} />}
            <h2 id="bill-form-title">{isEdit ? 'Edit bill' : 'Add New Bill'}</h2>
            {isModal && (
              <p className="panel-sub">
                {isEdit ? 'Update the details below, then save.' : 'Fill in the details to track a new payment.'}
              </p>
            )}
          </div>
          {showCancel && !isModal && (
            <button type="button" className="btn btn-ghost" onClick={handleCancel} disabled={submitting}>
              Cancel
            </button>
          )}
        </div>

        {localError && (
          <p className="inline-error" role="alert">
            {localError}
          </p>
        )}

        <label className="field">
          <span>Bill name</span>
          <input
            name="title"
            value={form.title}
            onChange={handleChange}
            placeholder="Electricity bill"
            maxLength={100}
            required
          />
        </label>

        <div className="field-row">
          <label className="field">
            <span>Amount (₹)</span>
            <input
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              value={form.amount}
              onChange={handleChange}
              placeholder="0"
              required
            />
          </label>

          <label className="field">
            <span>Category</span>
            <select name="category" value={form.category} onChange={handleChange}>
              {categoryOptions.map((category) => (
                <option key={category.name} value={category.name}>
                  {category.icon ? `${category.icon} ${category.name}` : category.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="field-row">
          <label className="field">
            <span>Due date</span>
            <input
              name="dueDate"
              type="date"
              value={form.dueDate}
              onChange={handleChange}
              required
            />
          </label>

          <label className="field">
            <span>Recurrence</span>
            <select name="recurrence" value={form.recurrence} onChange={handleChange}>
              {RECURRENCE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="field">
          <span>Custom reminder</span>
          <input
            name="customReminderAt"
            type="datetime-local"
            value={form.customReminderAt}
            onChange={handleChange}
          />
        </label>

        <label className="field">
          <span>Note</span>
          <textarea
            name="note"
            value={form.note}
            onChange={handleChange}
            placeholder="UPI ID, account no., landlord…"
            rows={2}
            maxLength={500}
          />
        </label>

        {isModal ? (
          <div className="bill-form-actions">
            <button type="button" className="btn btn-ghost" onClick={handleCancel} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Save bill'}
            </button>
          </div>
        ) : (
          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Add bill'}
          </button>
        )}
      </form>

      <ConfirmDialog
        open={Boolean(pendingPayload)}
        title="Confirm edit"
        billName={billLabel}
        message={`You are editing “${billLabel}”. Please review the changes below before saving.`}
        details={editChanges}
        confirmLabel="Yes, save changes"
        cancelLabel="No, go back"
        tone="primary"
        busy={submitting}
        onConfirm={confirmEdit}
        onCancel={() => setPendingPayload(null)}
      />
    </>
  );
}
