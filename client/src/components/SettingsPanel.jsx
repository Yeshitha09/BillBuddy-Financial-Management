import { useEffect, useRef, useState } from 'react';
import { useNavGuard, useNavigation } from '../navigation';
import BackButton from './BackButton';
import { clearBiometric, hasBiometric, platformBiometricAvailable, registerBiometric } from '../biometric';
import { RECURRENCE_OPTIONS } from '../constants';
import { exportBackup, exportBillsCsv, exportBillsPdf } from '../exportData';
import {
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  CURRENCY_OPTIONS,
  DASHBOARD_CARD_KEYS,
  REMINDER_LEAD_OPTIONS,
  clearAppPin,
  clearSessionUnlock,
  hasAppPin,
  setAppPin,
  verifyAppPin,
} from '../profileStore';
import ConfirmDialog from './ConfirmDialog';

const CARD_LABELS = {
  monthly: 'Total monthly expenses',
  paid: 'Total paid',
  pending: 'Pending amount',
  overdue: 'Overdue amount',
  upcoming: 'Upcoming bills',
};

const DATE_FORMATS = [
  { value: 'dmy', label: '16 Dec 2026' },
  { value: 'mdy', label: 'Dec 16, 2026' },
  { value: 'iso', label: '2026-12-16' },
];

function Switch({ on, label, disabled, onChange }) {
  return (
    <button
      type="button"
      className={`ios-switch ${on ? 'is-on' : ''}`}
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
    >
      <span />
    </button>
  );
}

function Group({ title, children }) {
  return (
    <section className="settings-group panel">
      <h2>{title}</h2>
      <div className="settings-rows">{children}</div>
    </section>
  );
}

function Row({ label, hint, children }) {
  return (
    <div className="settings-row">
      <div className="settings-row-copy">
        <p className="settings-row-label">{label}</p>
        {hint ? <p className="settings-row-hint">{hint}</p> : null}
      </div>
      <div className="settings-row-control">{children}</div>
    </div>
  );
}

function CategoryEditor({ draft, error, onChange, onCancel, onSave }) {
  const builtIn = Boolean(draft.builtIn);
  return (
    <div className="modal-backdrop" role="presentation" onClick={onCancel}>
      <form
        className="modal-dialog settings-modal"
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          onSave();
        }}
      >
        <BackButton onClick={onCancel} />
        <h3>{draft.id ? 'Edit category' : 'Add category'}</h3>
        <p>{builtIn ? 'Choose an icon and colour. Built-in names stay fixed.' : 'This category can be used on new bills.'}</p>
        {error ? (
          <p className="inline-error" role="alert">
            {error}
          </p>
        ) : null}
        <label className="field">
          <span>Name</span>
          <input
            value={draft.name}
            maxLength={40}
            disabled={builtIn}
            onChange={(event) => onChange({ ...draft, name: event.target.value })}
          />
        </label>
        <p className="settings-row-label">Icon</p>
        <div className="settings-choice-grid">
          {CATEGORY_ICONS.map((icon) => (
            <button
              key={icon}
              type="button"
              className={`settings-choice ${draft.icon === icon ? 'is-selected' : ''}`}
              onClick={() => onChange({ ...draft, icon })}
            >
              {icon}
            </button>
          ))}
        </div>
        <p className="settings-row-label">Colour</p>
        <div className="settings-choice-grid">
          {CATEGORY_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              className={`settings-swatch ${draft.color === color ? 'is-selected' : ''}`}
              style={{ background: color }}
              aria-label={color}
              onClick={() => onChange({ ...draft, color })}
            />
          ))}
        </div>
        <div className="bill-form-actions">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            Save category
          </button>
        </div>
      </form>
    </div>
  );
}

function blankCategory() {
  return { name: '', icon: '▣', color: CATEGORY_COLORS[0], builtIn: false };
}

export default function SettingsPanel({
  theme,
  prefs,
  profile,
  categories,
  bills,
  onThemeChange,
  onSavePrefs,
  onOpenProfile,
  onSaveCategories,
  onRenameCategory,
  onRestore,
  emailAvailable = false,
  smsAvailable = false,
  subpage = null,
}) {
  const nav = useNavigation();
  const categoryBaseline = useRef('');
  const baselineKey = useRef('');
  const [categoryDraft, setCategoryDraft] = useState(null);
  const [categoryError, setCategoryError] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [pinMode, setPinMode] = useState(null);
  const [pinForm, setPinForm] = useState({ pin: '', confirm: '', current: '' });
  const [pinError, setPinError] = useState('');
  const [biometricReady, setBiometricReady] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [restorePayload, setRestorePayload] = useState(null);
  const [restoreError, setRestoreError] = useState('');
  const [restoring, setRestoring] = useState(false);
  const restoreInput = useRef(null);

  useEffect(() => {
    let active = true;
    platformBiometricAvailable().then((ready) => {
      if (active) setBiometricReady(ready);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (subpage?.name === 'category') {
      setCategoryDraft((current) => {
        if (current) return current;
        if (!subpage.categoryId || subpage.categoryId === 'new') return blankCategory();
        return categories.find((item) => item.id === subpage.categoryId) || blankCategory();
      });
      return;
    }
    if (subpage?.name === 'pin') {
      setPinMode((current) => current || (subpage.pinMode === 'disable' ? 'disable' : 'create'));
      return;
    }
    setCategoryDraft(null);
    setPinMode(null);
    baselineKey.current = '';
    categoryBaseline.current = '';
  }, [subpage?.name, subpage?.categoryId, subpage?.pinMode, categories]);

  useEffect(() => {
    if (subpage?.name !== 'category' || !categoryDraft) return;
    const key = subpage.categoryId || 'new';
    if (baselineKey.current === key) return;
    baselineKey.current = key;
    categoryBaseline.current = JSON.stringify(categoryDraft);
  }, [subpage?.name, subpage?.categoryId, categoryDraft]);

  const categoryDirty = Boolean(
    subpage?.name === 'category' &&
      categoryDraft &&
      categoryBaseline.current &&
      JSON.stringify(categoryDraft) !== categoryBaseline.current
  );
  const pinDirty = Boolean(
    subpage?.name === 'pin' && (pinForm.pin || pinForm.confirm || pinForm.current)
  );
  useNavGuard(categoryDirty || pinDirty);

  function closeSubpage() {
    nav?.requestBack();
  }

  function patchPrefs(partial) {
    onSavePrefs({ ...prefs, ...partial });
  }

  function openNewCategory() {
    setCategoryError('');
    setCategoryDraft(blankCategory());
    nav?.go({ name: 'category', categoryId: 'new' });
  }

  function saveCategory() {
    const name = categoryDraft.name.trim();
    if (!name) {
      setCategoryError('Enter a category name.');
      return;
    }
    const duplicate = categories.some(
      (item) => item.name.toLowerCase() === name.toLowerCase() && item.id !== categoryDraft.id
    );
    if (duplicate) {
      setCategoryError('That category already exists.');
      return;
    }
    if (categoryDraft.id && !categoryDraft.builtIn) {
      const previous = categories.find((item) => item.id === categoryDraft.id);
      const next = categories.map((item) => (item.id === categoryDraft.id ? { ...item, ...categoryDraft, name } : item));
      onSaveCategories(next);
      if (previous && previous.name !== name) onRenameCategory(previous.name, name);
    } else if (!categoryDraft.id) {
      onSaveCategories([
        ...categories,
        { id: `custom-${Date.now()}`, name, icon: categoryDraft.icon, color: categoryDraft.color, builtIn: false },
      ]);
    } else {
      onSaveCategories(
        categories.map((item) =>
          item.id === categoryDraft.id ? { ...item, icon: categoryDraft.icon, color: categoryDraft.color } : item
        )
      );
    }
    nav?.leave(true);
  }

  function confirmDeleteCategory() {
    if (!pendingDelete) return;
    onSaveCategories(categories.filter((item) => item.id !== pendingDelete.id));
    setPendingDelete(null);
  }

  function submitPin(event) {
    event.preventDefault();
    setPinError('');
    if (pinMode === 'create') {
      if (pinForm.pin.length < 4) {
        setPinError('Use at least 4 digits.');
        return;
      }
      if (pinForm.pin !== pinForm.confirm) {
        setPinError('PIN and confirmation do not match.');
        return;
      }
      setAppPin(pinForm.pin);
      patchPrefs({ appLockEnabled: true });
    } else if (!verifyAppPin(pinForm.current)) {
      setPinError('Current PIN is incorrect.');
      return;
    } else {
      clearAppPin();
      clearBiometric();
      clearSessionUnlock();
      patchPrefs({ appLockEnabled: false, biometricEnabled: false });
    }
    setPinForm({ pin: '', confirm: '', current: '' });
    nav?.leave(true);
  }

  async function toggleBiometric(next) {
    if (!prefs.appLockEnabled) return;
    setBiometricBusy(true);
    setRestoreError('');
    try {
      if (next) {
        await registerBiometric();
        patchPrefs({ biometricEnabled: true });
      } else {
        clearBiometric();
        patchPrefs({ biometricEnabled: false });
      }
    } catch (err) {
      setRestoreError(err?.message || 'Biometric setup was cancelled.');
    } finally {
      setBiometricBusy(false);
    }
  }

  function readRestoreFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const payload = JSON.parse(String(reader.result || ''));
        if (!payload || payload.version !== 1 || !Array.isArray(payload.bills)) {
          setRestoreError('That file is not a BillBuddy backup.');
          return;
        }
        setRestoreError('');
        setRestorePayload(payload);
      } catch {
        setRestoreError('Could not read that backup file.');
      }
    };
    reader.readAsText(file);
  }

  async function confirmRestore() {
    if (!restorePayload) return;
    setRestoring(true);
    try {
      await onRestore(restorePayload);
      setRestorePayload(null);
    } catch (err) {
      setRestoreError(err?.message || 'Restore failed.');
    } finally {
      setRestoring(false);
    }
  }

  return (
    <div className="settings-page">
      <Group title="Profile">
        <Row label={profile.fullName || 'My profile'} hint={profile.email || 'Name, email, and account details'}>
          <button type="button" className="btn btn-primary btn-sm" onClick={onOpenProfile}>
            Open
          </button>
        </Row>
      </Group>

      <Group title="Appearance">
        <Row label="Theme" hint="Light or dark, used across BillBuddy">
          <div className="settings-segment">
            <button
              type="button"
              className={theme === 'light' ? 'is-active' : ''}
              onClick={() => onThemeChange('light')}
            >
              Light
            </button>
            <button
              type="button"
              className={theme === 'dark' ? 'is-active' : ''}
              onClick={() => onThemeChange('dark')}
            >
              Dark
            </button>
          </div>
        </Row>
      </Group>

      <Group title="Notifications & reminders">
        <Row label="Bill reminders" hint="Show due bills in the bell and reminder panel">
          <Switch
            label="Bill reminders"
            on={prefs.remindersEnabled}
            onChange={(remindersEnabled) => patchPrefs({ remindersEnabled })}
          />
        </Row>
        <Row label="Remind me" hint="How many days before the due date">
          <select
            className="settings-select"
            value={prefs.reminderLeadDays}
            disabled={!prefs.remindersEnabled}
            aria-label="Reminder timing"
            onChange={(event) => patchPrefs({ reminderLeadDays: Number(event.target.value) })}
          >
            {REMINDER_LEAD_OPTIONS.map((days) => (
              <option key={days} value={days}>
                {days} {days === 1 ? 'day' : 'days'} before
              </option>
            ))}
          </select>
        </Row>
        <Row label="Overdue notifications" hint="One reminder each day until the bill is paid">
          <Switch
            label="Overdue notifications"
            on={prefs.overdueNotifications}
            disabled={!prefs.remindersEnabled}
            onChange={(overdueNotifications) => patchPrefs({ overdueNotifications })}
          />
        </Row>
        <Row label="Due date reminders" hint="7 days, 3 days, 1 day, and the morning of the due date">
          <Switch
            label="Due date reminders"
            on={prefs.dueReminders !== false}
            disabled={!prefs.remindersEnabled}
            onChange={(dueReminders) => patchPrefs({ dueReminders })}
          />
        </Row>
        <Row label="Payment confirmations" hint="When a bill is marked paid">
          <Switch
            label="Payment confirmations"
            on={prefs.paymentReminders !== false}
            disabled={!prefs.remindersEnabled}
            onChange={(paymentReminders) => patchPrefs({ paymentReminders })}
          />
        </Row>
        <Row label="Subscription reminders" hint="Renewals for bills in the Subscription category">
          <Switch
            label="Subscription reminders"
            on={prefs.subscriptionReminders !== false}
            disabled={!prefs.remindersEnabled}
            onChange={(subscriptionReminders) => patchPrefs({ subscriptionReminders })}
          />
        </Row>
        <Row
          label="Email reminders"
          hint={emailAvailable ? 'Send each new reminder to your account email' : 'Add SMTP settings on the server to turn email on'}
        >
          <Switch
            label="Email reminders"
            on={Boolean(prefs.emailEnabled)}
            disabled={!prefs.remindersEnabled || !emailAvailable}
            onChange={(emailEnabled) => patchPrefs({ emailEnabled })}
          />
        </Row>
        <Row
          label="Text messages"
          hint={
            smsAvailable
              ? `Sent to ${profile.phone || 'the phone number on your profile'}`
              : 'Add Twilio or MSG91 in server/.env. Reminders then go to the phone number on your profile.'
          }
        >
          <Switch
            label="Text messages"
            on={prefs.smsEnabled !== false}
            disabled={!prefs.remindersEnabled || !smsAvailable}
            onChange={(smsEnabled) => patchPrefs({ smsEnabled })}
          />
        </Row>
        <Row label="Reminder time" hint="Daily reminders are created after this time">
          <input
            className="settings-select"
            type="time"
            aria-label="Reminder time"
            value={prefs.reminderTime || '09:00'}
            disabled={!prefs.remindersEnabled}
            onChange={(event) => patchPrefs({ reminderTime: event.target.value })}
          />
        </Row>
        <Row label="Browser notifications" hint="Asks permission so new reminders can appear while BillBuddy is open">
          <Switch
            label="Browser notifications"
            on={Boolean(prefs.browserNotifications)}
            disabled={!prefs.remindersEnabled}
            onChange={async (browserNotifications) => {
              if (!browserNotifications) {
                patchPrefs({ browserNotifications: false });
                return;
              }
              if (!('Notification' in window)) return;
              const permission = await Notification.requestPermission();
              patchPrefs({ browserNotifications: permission === 'granted' });
            }}
          />
        </Row>
      </Group>

      <Group title="Manage categories">
        {categories.map((category) => (
          <div className="settings-row" key={category.id}>
            <div className="settings-category">
              <span className="settings-category-icon" style={{ background: category.color }}>
                {category.icon}
              </span>
              <div>
                <p className="settings-row-label">{category.name}</p>
                <p className="settings-row-hint">{category.builtIn ? 'Built in' : 'Custom'}</p>
              </div>
            </div>
            <div className="settings-row-control">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setCategoryError(''); setCategoryDraft(category); nav?.go({ name: 'category', categoryId: category.id }); }}>
                Edit
              </button>
              {!category.builtIn && (
                <button type="button" className="btn btn-ghost btn-sm btn-danger-text" onClick={() => setPendingDelete(category)}>
                  Delete
                </button>
              )}
            </div>
          </div>
        ))}
        <div className="settings-row">
          <button type="button" className="btn btn-primary btn-sm" onClick={openNewCategory}>
            Add category
          </button>
        </div>
      </Group>

      <Group title="Security & privacy">
        <Row label="App lock" hint={hasAppPin() && prefs.appLockEnabled ? 'PIN is set for this device' : 'Ask for a PIN when BillBuddy opens'}>
          <Switch
            label="App lock"
            on={prefs.appLockEnabled}
            onChange={(next) => {
              setPinError('');
              setPinForm({ pin: '', confirm: '', current: '' });
              if (next && hasAppPin()) {
                patchPrefs({ appLockEnabled: true });
                return;
              }
              setPinMode(next ? 'create' : 'disable');
              nav?.go({ name: 'pin', pinMode: next ? 'create' : 'disable' });
            }}
          />
        </Row>
        <Row
          label="Device unlock"
          hint={
            biometricReady
              ? 'Use this device’s biometric check along with your PIN'
              : 'Not available in this browser'
          }
        >
          <Switch
            label="Device unlock"
            on={prefs.biometricEnabled && hasBiometric()}
            disabled={!biometricReady || !prefs.appLockEnabled || biometricBusy}
            onChange={toggleBiometric}
          />
        </Row>
        <Row label="Hide amounts" hint="Replace money values with dots until you turn this off">
          <Switch label="Hide amounts" on={prefs.hideAmounts} onChange={(hideAmounts) => patchPrefs({ hideAmounts })} />
        </Row>
      </Group>

      <Group title="Data & backup">
        <Row label="Export CSV" hint="Bills and payment history, with the real amounts">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => exportBillsCsv(bills)}>
            Download CSV
          </button>
        </Row>
        <Row label="Export PDF" hint="A printable copy of the same records">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => exportBillsPdf(bills)}>
            Download PDF
          </button>
        </Row>
        <Row label="Backup" hint="Preferences, categories, and bills as a JSON file">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => exportBackup({ profile, prefs, categories, bills })}
          >
            Download backup
          </button>
        </Row>
        <Row label="Restore" hint="Imports settings and adds bills that are not already here">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => restoreInput.current?.click()}>
            Choose backup
          </button>
          <input
            ref={restoreInput}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={readRestoreFile}
          />
        </Row>
      </Group>

      <Group title="Bill preferences">
        <Row label="Default reminder" hint="Used by the bell and the reminder panel">
          <select
            className="settings-select"
            value={prefs.reminderLeadDays}
            disabled={!prefs.remindersEnabled}
            aria-label="Default reminder"
            onChange={(event) => patchPrefs({ reminderLeadDays: Number(event.target.value) })}
          >
            {REMINDER_LEAD_OPTIONS.map((days) => (
              <option key={days} value={days}>
                {days} {days === 1 ? 'day' : 'days'} before
              </option>
            ))}
          </select>
        </Row>
        <Row label="New bills repeat" hint="Pre-selected recurrence when you add a bill">
          <select
            className="settings-select"
            value={prefs.defaultRecurrence}
            aria-label="Default recurrence"
            onChange={(event) => patchPrefs({ defaultRecurrence: event.target.value })}
          >
            {RECURRENCE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Row>
        <Row label="Date format" hint="How due dates are written">
          <select
            className="settings-select"
            value={prefs.dateFormat}
            aria-label="Date format"
            onChange={(event) => patchPrefs({ dateFormat: event.target.value })}
          >
            {DATE_FORMATS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Row>
        <Row label="Week starts on" hint="Used by the calendar">
          <select
            className="settings-select"
            value={prefs.weekStartsOn}
            aria-label="Week start"
            onChange={(event) => patchPrefs({ weekStartsOn: Number(event.target.value) })}
          >
            <option value={0}>Sunday</option>
            <option value={1}>Monday</option>
          </select>
        </Row>
      </Group>

      <Group title="Dashboard preferences">
        {DASHBOARD_CARD_KEYS.map((key) => (
          <Row key={key} label={CARD_LABELS[key]}>
            <Switch
              label={CARD_LABELS[key]}
              on={prefs.dashboardCards[key] !== false}
              onChange={(visible) =>
                patchPrefs({ dashboardCards: { ...prefs.dashboardCards, [key]: visible } })
              }
            />
          </Row>
        ))}
        <Row label="Hide financial amounts" hint="Same privacy switch as Security">
          <Switch label="Hide financial amounts" on={prefs.hideAmounts} onChange={(hideAmounts) => patchPrefs({ hideAmounts })} />
        </Row>
      </Group>

      <Group title="Currency">
        <Row label="Display currency" hint="Used everywhere amounts are shown">
          <select
            className="settings-select"
            value={prefs.currency}
            aria-label="Currency"
            onChange={(event) => patchPrefs({ currency: event.target.value })}
          >
            {CURRENCY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Row>
      </Group>

      {restoreError ? <p className="inline-error">{restoreError}</p> : null}

      <Group title="About">
        <Row
          label="BillBuddy"
          hint="Track due dates, recurring payments, reminders, and spending without missing a bill."
        />
      </Group>

      {categoryDraft && (
        <CategoryEditor
          draft={categoryDraft}
          error={categoryError}
          onChange={setCategoryDraft}
          onCancel={closeSubpage}
          onSave={saveCategory}
        />
      )}

      {pinMode && (
        <div className="modal-backdrop" role="presentation" onClick={closeSubpage}>
          <form className="modal-dialog settings-modal" onClick={(event) => event.stopPropagation()} onSubmit={submitPin}>
            <BackButton onClick={closeSubpage} />
            <h3>{pinMode === 'create' ? 'Set app PIN' : 'Turn off app lock'}</h3>
            <p>
              {pinMode === 'create'
                ? 'Choose a 4 to 6 digit PIN. BillBuddy will ask for it the next time it opens.'
                : 'Enter the current PIN to remove the lock.'}
            </p>
            {pinError ? (
              <p className="inline-error" role="alert">
                {pinError}
              </p>
            ) : null}
            {pinMode === 'create' ? (
              <>
                <label className="field">
                  <span>PIN</span>
                  <input
                    type="password"
                    inputMode="numeric"
                    value={pinForm.pin}
                    onChange={(event) => setPinForm((prev) => ({ ...prev, pin: event.target.value.replace(/\D/g, '').slice(0, 6) }))}
                  />
                </label>
                <label className="field">
                  <span>Confirm PIN</span>
                  <input
                    type="password"
                    inputMode="numeric"
                    value={pinForm.confirm}
                    onChange={(event) =>
                      setPinForm((prev) => ({ ...prev, confirm: event.target.value.replace(/\D/g, '').slice(0, 6) }))
                    }
                  />
                </label>
              </>
            ) : (
              <label className="field">
                <span>Current PIN</span>
                <input
                  type="password"
                  inputMode="numeric"
                  value={pinForm.current}
                  onChange={(event) =>
                    setPinForm((prev) => ({ ...prev, current: event.target.value.replace(/\D/g, '').slice(0, 6) }))
                  }
                />
              </label>
            )}
            <div className="bill-form-actions">
              <button type="button" className="btn btn-ghost" onClick={closeSubpage}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                {pinMode === 'create' ? 'Save PIN' : 'Turn off'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete category"
        message={
          pendingDelete
            ? `Remove “${pendingDelete.name}” from the category list? Bills already using it keep that label.`
            : ''
        }
        confirmLabel="Delete category"
        cancelLabel="Keep it"
        tone="danger"
        onConfirm={confirmDeleteCategory}
        onCancel={() => setPendingDelete(null)}
      />

      <ConfirmDialog
        open={Boolean(restorePayload)}
        title="Restore backup"
        message="This updates settings and categories on this device, then adds bills from the file that are not already in BillBuddy. Existing bills stay."
        confirmLabel={restoring ? 'Restoring…' : 'Restore'}
        cancelLabel="Cancel"
        busy={restoring}
        onConfirm={confirmRestore}
        onCancel={() => setRestorePayload(null)}
      />
    </div>
  );
}
