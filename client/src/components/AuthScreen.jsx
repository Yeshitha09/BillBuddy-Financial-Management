import { useState } from 'react';
import { forgotPassword, login, resetPassword, signup } from '../api/authApi';

function normalizePhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  let local = digits;
  if (local.startsWith('91') && local.length === 12) local = local.slice(2);
  if (local.startsWith('0') && local.length === 11) local = local.slice(1);
  return local;
}

function isIndianMobile(value) {
  return /^[6-9]\d{9}$/.test(normalizePhone(value));
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function passwordIssue(value) {
  if (!value || value.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return 'Use at least one letter and one number.';
  return '';
}

function PasswordField({ label, value, onChange, autoComplete }) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="field">
      <span>{label}</span>
      <span className="auth-password">
        <input
          type={visible ? 'text' : 'password'}
          value={value}
          autoComplete={autoComplete}
          onChange={(event) => onChange(event.target.value)}
        />
        <button type="button" onClick={() => setVisible((current) => !current)}>
          {visible ? 'Hide' : 'Show'}
        </button>
      </span>
    </label>
  );
}

export default function AuthScreen({ initialMode = 'login', resetToken = '', onAuthenticated }) {
  const [mode, setMode] = useState(resetToken ? 'reset' : initialMode);
  const [token, setToken] = useState(resetToken);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [signupForm, setSignupForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [loginForm, setLoginForm] = useState({ identifier: '', password: '', rememberMe: true });
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetForm, setResetForm] = useState({ password: '', confirmPassword: '' });

  function switchMode(next) {
    setError('');
    setNotice('');
    setMode(next);
  }

  async function submitSignup(event) {
    event.preventDefault();
    setError('');
    if (!signupForm.fullName.trim()) return setError('Full name is required.');
    if (!isEmail(signupForm.email)) return setError('Enter a valid email address.');
    if (!isIndianMobile(signupForm.phone)) return setError('Enter a valid 10-digit Indian mobile number.');
    const issue = passwordIssue(signupForm.password);
    if (issue) return setError(issue);
    if (signupForm.password !== signupForm.confirmPassword) return setError('Password and confirmation do not match.');

    setBusy(true);
    try {
      const user = await signup({
        ...signupForm,
        fullName: signupForm.fullName.trim(),
        email: signupForm.email.trim(),
        phone: normalizePhone(signupForm.phone),
      });
      onAuthenticated(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitLogin(event) {
    event.preventDefault();
    setError('');
    const identifier = loginForm.identifier.trim();
    if (!identifier) return setError('Enter your email address or phone number.');
    if (!identifier.includes('@') && !isIndianMobile(identifier)) {
      return setError('Enter a valid email address or 10-digit Indian mobile number.');
    }
    if (!loginForm.password) return setError('Password is required.');

    setBusy(true);
    try {
      const user = await login({
        identifier,
        password: loginForm.password,
        rememberMe: loginForm.rememberMe,
      });
      onAuthenticated(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitForgot(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!isEmail(forgotEmail)) return setError('Enter the email address on your account.');
    setBusy(true);
    try {
      const result = await forgotPassword(forgotEmail.trim());
      if (result.resetUrl) {
        const nextToken = new URL(result.resetUrl).searchParams.get('reset');
        if (nextToken) {
          setToken(nextToken);
          setNotice('Choose a new password, then log in with it.');
          setMode('reset');
          return;
        }
      }
      setNotice(result.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitReset(event) {
    event.preventDefault();
    setError('');
    const issue = passwordIssue(resetForm.password);
    if (issue) return setError(issue);
    if (resetForm.password !== resetForm.confirmPassword) return setError('Password and confirmation do not match.');
    setBusy(true);
    try {
      const result = await resetPassword({ token, ...resetForm });
      setNotice(result.message);
      window.history.replaceState({}, '', window.location.pathname);
      setMode('login');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const title = {
    login: 'Welcome back',
    signup: 'Create your account',
    forgot: 'Reset your password',
    reset: 'Choose a new password',
  }[mode];

  return (
    <main className="auth-screen">
      <section className="auth-card">
        <div className="auth-brand">
          <span className="auth-logo" aria-hidden>
            B
          </span>
          <div>
            <p className="auth-name">BillBuddy</p>
            <p className="auth-tagline">Never miss a bill again.</p>
          </div>
        </div>
        <h1>{title}</h1>
        {error ? (
          <p className="inline-error" role="alert">
            {error}
          </p>
        ) : null}
        {notice ? <p className="auth-notice">{notice}</p> : null}

        {mode === 'signup' && (
          <form className="auth-form" onSubmit={submitSignup} noValidate>
            <label className="field">
              <span>Full name</span>
              <input
                value={signupForm.fullName}
                maxLength={80}
                onChange={(event) => setSignupForm((prev) => ({ ...prev, fullName: event.target.value }))}
              />
            </label>
            <label className="field">
              <span>Email address</span>
              <input
                type="email"
                value={signupForm.email}
                onChange={(event) => setSignupForm((prev) => ({ ...prev, email: event.target.value }))}
              />
            </label>
            <label className="field">
              <span>Phone number</span>
              <span className="auth-phone">
                <span>+91</span>
                <input
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="9876543210"
                  value={signupForm.phone}
                  onChange={(event) =>
                    setSignupForm((prev) => ({ ...prev, phone: event.target.value.replace(/\D/g, '').slice(0, 10) }))
                  }
                />
              </span>
            </label>
            <PasswordField
              label="Password"
              autoComplete="new-password"
              value={signupForm.password}
              onChange={(password) => setSignupForm((prev) => ({ ...prev, password }))}
            />
            <PasswordField
              label="Confirm password"
              autoComplete="new-password"
              value={signupForm.confirmPassword}
              onChange={(confirmPassword) => setSignupForm((prev) => ({ ...prev, confirmPassword }))}
            />
            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? 'Creating account…' : 'Create account'}
            </button>
            <p className="auth-switch">
              Already have an account?{' '}
              <button type="button" onClick={() => switchMode('login')}>
                Log in
              </button>
            </p>
          </form>
        )}

        {mode === 'login' && (
          <form className="auth-form" onSubmit={submitLogin} noValidate>
            <label className="field">
              <span>Email address or phone number</span>
              <input
                value={loginForm.identifier}
                autoComplete="username"
                onChange={(event) => setLoginForm((prev) => ({ ...prev, identifier: event.target.value }))}
              />
            </label>
            <PasswordField
              label="Password"
              autoComplete="current-password"
              value={loginForm.password}
              onChange={(password) => setLoginForm((prev) => ({ ...prev, password }))}
            />
            <div className="auth-row">
              <label className="auth-check">
                <input
                  type="checkbox"
                  checked={loginForm.rememberMe}
                  onChange={(event) => setLoginForm((prev) => ({ ...prev, rememberMe: event.target.checked }))}
                />
                Remember me
              </label>
              <button type="button" className="auth-link" onClick={() => switchMode('forgot')}>
                Forgot password?
              </button>
            </div>
            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? 'Logging in…' : 'Log in'}
            </button>
            <p className="auth-switch">
              New to BillBuddy?{' '}
              <button type="button" onClick={() => switchMode('signup')}>
                Create a new account
              </button>
            </p>
          </form>
        )}

        {mode === 'forgot' && (
          <form className="auth-form" onSubmit={submitForgot} noValidate>
            <label className="field">
              <span>Email address</span>
              <input
                type="email"
                value={forgotEmail}
                onChange={(event) => setForgotEmail(event.target.value)}
              />
            </label>
            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? 'Sending…' : 'Send reset link'}
            </button>
            {token ? (
              <button type="button" className="btn btn-ghost btn-block" onClick={() => switchMode('reset')}>
                Continue to reset password
              </button>
            ) : null}
            <p className="auth-switch">
              <button type="button" onClick={() => switchMode('login')}>
                Back to log in
              </button>
            </p>
          </form>
        )}

        {mode === 'reset' && (
          <form className="auth-form" onSubmit={submitReset} noValidate>
            <PasswordField
              label="New password"
              autoComplete="new-password"
              value={resetForm.password}
              onChange={(password) => setResetForm((prev) => ({ ...prev, password }))}
            />
            <PasswordField
              label="Confirm password"
              autoComplete="new-password"
              value={resetForm.confirmPassword}
              onChange={(confirmPassword) => setResetForm((prev) => ({ ...prev, confirmPassword }))}
            />
            <button type="submit" className="btn btn-primary btn-block" disabled={busy || !token}>
              {busy ? 'Updating…' : 'Update password'}
            </button>
            <p className="auth-switch">
              <button type="button" onClick={() => switchMode('login')}>
                Back to log in
              </button>
            </p>
          </form>
        )}
      </section>
    </main>
  );
}
