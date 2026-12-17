import { useEffect, useMemo, useState } from 'react';
import { useNavGuard, useNavigation } from '../navigation';
import { CURRENCY_OPTIONS, getInitials } from '../profileStore';

export default function ProfilePage({
  profile,
  prefs,
  onSaveProfile,
  onSavePrefs,
  onRequestLogout,
  editing = false,
  onBeginEdit,
}) {
  const nav = useNavigation();
  const [draft, setDraft] = useState({ phone: '', ...profile });
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!editing) setDraft({ phone: '', ...profile });
  }, [profile, editing]);

  const phoneKey = (value) => String(value || '').replace(/\D/g, '').replace(/^91/, '').slice(-10);
  const profileDirty =
    editing &&
    (draft.fullName.trim() !== (profile.fullName || '') ||
      draft.email.trim() !== (profile.email || '') ||
      phoneKey(draft.phone) !== phoneKey(profile.phone));
  useNavGuard(profileDirty);

  const initials = useMemo(() => getInitials(profile.fullName), [profile.fullName]);

  function handleEdit() {
    setFormError('');
    setDraft({ phone: '', ...profile });
    onBeginEdit?.();
  }

  function handleCancel() {
    setFormError('');
    nav?.requestBack();
  }

  async function handleSaveProfile(event) {
    event.preventDefault();
    if (!draft.fullName.trim()) {
      setFormError('Full name is required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
      setFormError('Enter a valid email address.');
      return;
    }
    const phoneDigits = String(draft.phone || '').replace(/\D/g, '').replace(/^91/, '');
    if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
      setFormError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    try {
      await onSaveProfile({
        fullName: draft.fullName.trim(),
        email: draft.email.trim(),
        phone: phoneDigits,
        accountType: 'Personal Account',
      });
      setFormError('');
    } catch (err) {
      setFormError(err.message || 'Could not save your profile.');
    }
  }

  function updatePref(partial) {
    onSavePrefs({ ...prefs, ...partial });
  }

  return (
    <section className="profile-page fade-in">
      <div className="panel profile-sheet">
        <header className="profile-identity">
          <div className="profile-identity-left">
            <div className="profile-avatar-lg" aria-hidden>
              {initials}
            </div>
            <div className="profile-identity-text">
              <h2 className="profile-hero-name">{profile.fullName || 'Add your name'}</h2>
              <p className="profile-hero-email">{profile.email || 'Email not added'}</p>
              <p className="profile-account-type">{profile.phone || 'Phone not added'}</p>
              <p className="profile-account-type">Personal Account</p>
            </div>
          </div>
          {!editing ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleEdit}>
              Edit
            </button>
          ) : null}
        </header>

        <section className="profile-section">
          <h3 className="profile-section-title">Personal information</h3>
          {editing ? (
            <form className="profile-form" onSubmit={handleSaveProfile} noValidate>
              {formError && (
                <p className="inline-error" role="alert">
                  {formError}
                </p>
              )}
              <label className="field">
                <span>Full name</span>
                <input
                  value={draft.fullName}
                  onChange={(e) => setDraft((prev) => ({ ...prev, fullName: e.target.value }))}
                  placeholder="Your full name"
                  maxLength={80}
                  required
                />
              </label>
              <label className="field">
                <span>Email</span>
                <input
                  type="email"
                  value={draft.email}
                  onChange={(e) => setDraft((prev) => ({ ...prev, email: e.target.value }))}
                  placeholder="name@example.com"
                  maxLength={120}
                  required
                />
              </label>
              <label className="field">
                <span>Phone</span>
                <input
                  inputMode="numeric"
                  value={String(draft.phone || '').replace(/^\+91/, '')}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))
                  }
                  placeholder="9876543210"
                  maxLength={10}
                  required
                />
              </label>
              <div className="profile-row">
                <span className="profile-row-label">Account type</span>
                <span className="profile-row-value">Personal Account</span>
              </div>
              <div className="profile-actions">
                <button type="submit" className="btn btn-primary btn-sm">
                  Save
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={handleCancel}>
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="profile-rows">
              <div className="profile-row">
                <span className="profile-row-label">Full name</span>
                <span className="profile-row-value">{profile.fullName || '—'}</span>
              </div>
              <div className="profile-row">
                <span className="profile-row-label">Email</span>
                <span className="profile-row-value">{profile.email || '—'}</span>
              </div>
              <div className="profile-row">
                <span className="profile-row-label">Phone</span>
                <span className="profile-row-value">{profile.phone || '—'}</span>
              </div>
              <div className="profile-row">
                <span className="profile-row-label">Account type</span>
                <span className="profile-row-value">Personal Account</span>
              </div>
            </div>
          )}
        </section>

        <section className="profile-section">
          <h3 className="profile-section-title">Preferences</h3>
          <div className="profile-rows">
            <div className="profile-row profile-row-control">
              <span className="profile-row-label">Currency</span>
              <select
                className="profile-inline-select"
                value={prefs.currency}
                onChange={(e) => updatePref({ currency: e.target.value })}
                aria-label="Currency"
              >
                {CURRENCY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.value}
                  </option>
                ))}
              </select>
            </div>

            <div className="profile-row profile-row-control">
              <span className="profile-row-label">Reminders</span>
              <label className="profile-switch">
                <input
                  type="checkbox"
                  checked={prefs.remindersEnabled}
                  onChange={(e) => updatePref({ remindersEnabled: e.target.checked })}
                />
                <span>{prefs.remindersEnabled ? 'On' : 'Off'}</span>
              </label>
            </div>

            <div className="profile-row profile-row-control">
              <span className="profile-row-label">Remind within</span>
              <select
                className="profile-inline-select"
                value={prefs.reminderLeadDays}
                disabled={!prefs.remindersEnabled}
                onChange={(e) => updatePref({ reminderLeadDays: Number(e.target.value) })}
                aria-label="Reminder lead days"
              >
                <option value={1}>1 day</option>
                <option value={3}>3 days</option>
                <option value={5}>5 days</option>
                <option value={7}>7 days</option>
              </select>
            </div>
          </div>
        </section>

        <section className="profile-section profile-section-last profile-logout-wrap">
          <button type="button" className="btn btn-danger btn-sm profile-logout-btn" onClick={onRequestLogout}>
            Log out
          </button>
        </section>
      </div>
    </section>
  );
}
