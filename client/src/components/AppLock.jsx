import { useState } from 'react';
import { verifyBiometric } from '../biometric';
import { verifyAppPin } from '../profileStore';

export default function AppLock({ biometric = false, onUnlock }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function submit(event) {
    event.preventDefault();
    setError('');
    if (!verifyAppPin(pin)) {
      setError('Incorrect PIN.');
      return;
    }
    onUnlock();
  }

  async function unlockWithBiometric() {
    setError('');
    setBusy(true);
    try {
      await verifyBiometric();
      onUnlock();
    } catch (err) {
      setError(err?.message || 'Biometric unlock was cancelled.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app-lock">
      <form className="panel app-lock-card" onSubmit={submit}>
        <p className="eyebrow">BillBuddy</p>
        <h1>Unlock</h1>
        <p className="lede">Enter your PIN to open this workspace.</p>
        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}
        <label className="field">
          <span>PIN</span>
          <input
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            value={pin}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 6))}
            autoFocus
          />
        </label>
        <button type="submit" className="btn btn-primary btn-block" disabled={pin.length < 4}>
          Unlock
        </button>
        {biometric && (
          <button
            type="button"
            className="btn btn-ghost btn-block"
            onClick={unlockWithBiometric}
            disabled={busy}
          >
            {busy ? 'Waiting for device…' : 'Unlock with device'}
          </button>
        )}
      </form>
    </div>
  );
}
