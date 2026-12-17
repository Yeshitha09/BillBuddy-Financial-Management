import { useEffect, useRef, useState } from 'react';
import { getInitials } from '../profileStore';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'bills', label: 'All Bills', icon: 'bills' },
  { id: 'calendar', label: 'Calendar', icon: 'calendar' },
  { id: 'analytics', label: 'Analytics', icon: 'analytics' },
  { id: 'history', label: 'Payment History', icon: 'history' },
];

function NavIcon({ name }) {
  const props = {
    className: 'nav-svg',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '1.7',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };

  if (name === 'dashboard') {
    return (
      <svg {...props}>
        <rect x="3.5" y="3.5" width="7.2" height="7.2" rx="2" />
        <rect x="13.3" y="3.5" width="7.2" height="4.4" rx="1.8" />
        <rect x="13.3" y="10.6" width="7.2" height="9.9" rx="2" />
        <rect x="3.5" y="13.3" width="7.2" height="7.2" rx="2" />
      </svg>
    );
  }

  if (name === 'bills') {
    return (
      <svg {...props}>
        <path d="M7.2 3.6h8.2a1.6 1.6 0 0 1 1.6 1.6v14.7l-1.9-1.15-1.85 1.15-1.85-1.15-1.85 1.15-1.85-1.15-1.9 1.15V5.2a1.6 1.6 0 0 1 1.6-1.6z" />
        <path d="M9.1 8h5.2M9.1 11.4h5.2M9.1 14.8h3.2" />
      </svg>
    );
  }

  if (name === 'calendar') {
    return (
      <svg {...props}>
        <rect x="3.6" y="5" width="16.8" height="15.2" rx="2.4" />
        <path d="M3.6 9.4h16.8M8 3.4v3.2M16 3.4v3.2" />
      </svg>
    );
  }

  if (name === 'analytics') {
    return (
      <svg {...props}>
        <path d="M4 16.5 8.6 11l3.3 3.2L20 7.2" />
        <path d="M14.8 7.2H20v5.1" />
      </svg>
    );
  }

  if (name === 'history') {
    return (
      <svg {...props}>
        <path d="M4.8 12a7.2 7.2 0 1 0 1.7-4.7" />
        <path d="M4.2 4.8v3.6h3.6" />
        <path d="M12 8.4V12l2.5 1.6" />
      </svg>
    );
  }

  return (
    <svg {...props}>
      <path d="M10.1 3.7h3.8l.45 1.9a5.6 5.6 0 0 1 1.55.9l1.8-.95 2.7 2.7-.95 1.8c.4.48.7 1 .9 1.55l1.9.45v3.8l-1.9.45a5.6 5.6 0 0 1-.9 1.55l.95 1.8-2.7 2.7-1.8-.95a5.6 5.6 0 0 1-1.55.9l-.45 1.9h-3.8l-.45-1.9a5.6 5.6 0 0 1-1.55-.9l-1.8.95-2.7-2.7.95-1.8a5.6 5.6 0 0 1-.9-1.55l-1.9-.45v-3.8l1.9-.45c.2-.55.5-1.07.9-1.55l-.95-1.8 2.7-2.7 1.8.95a5.6 5.6 0 0 1 1.55-.9l.45-1.9z" />
      <circle cx="12" cy="12" r="2.15" />
    </svg>
  );
}

export default function AppShell({
  view,
  onNavigate,
  searchQuery,
  onSearchChange,
  reminders = [],
  unreadCount = 0,
  notificationPanel = null,
  notificationsOpen,
  onToggleNotifications,
  onRefresh,
  sidebarOpen,
  onToggleSidebar,
  profile,
  children,
}) {
  const reminderCount = Number.isFinite(unreadCount) ? unreadCount : reminders.length;
  const notifRef = useRef(null);
  const [refreshing, setRefreshing] = useState(false);
  const fullName = profile?.fullName || 'Yeshitha P';
  const initials = getInitials(fullName);

  useEffect(() => {
    if (!notificationsOpen) return undefined;

    function handleClick(event) {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        onToggleNotifications();
      }
    }

    function handleKey(event) {
      if (event.key === 'Escape') onToggleNotifications();
    }

    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [notificationsOpen, onToggleNotifications]);

  function go(viewId) {
    onNavigate(viewId);
    onToggleSidebar(false);
  }

  async function handleRefresh() {
    if (refreshing || !onRefresh) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className={`app-shell ${sidebarOpen ? 'is-sidebar-open' : ''}`}>
      <aside className="sidebar" aria-label="Main navigation">
        <div className="sidebar-brand" title="BillBuddy">
          <div className="brand-mark" aria-hidden>
            B
          </div>
          <div className="sidebar-brand-text">
            <p className="brand-name">BillBuddy</p>
            <p className="brand-tag">Finance OS</p>
          </div>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${view === item.id ? 'is-active' : ''}`}
              onClick={() => go(item.id)}
              title={item.label}
              aria-label={item.label}
            >
              <span className="nav-icon" aria-hidden>
                <NavIcon name={item.icon} />
              </span>
              <span className="nav-label">{item.label}</span>
            </button>
          ))}

          <button
            type="button"
            className={`nav-item ${view === 'settings' || view === 'profile' ? 'is-active' : ''}`}
            onClick={() => go('settings')}
            title="Settings"
            aria-label="Settings"
          >
            <span className="nav-icon" aria-hidden>
              <NavIcon name="settings" />
            </span>
            <span className="nav-label">Settings</span>
          </button>
        </nav>
      </aside>

      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close menu"
          onClick={() => onToggleSidebar(false)}
        />
      )}

      <div className="shell-main">
        <header className="shell-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-ghost btn-icon mobile-menu-btn"
              aria-label={sidebarOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={sidebarOpen}
              onClick={() => onToggleSidebar(!sidebarOpen)}
            >
              ☰
            </button>
            <label className="search-field">
              <span className="search-icon" aria-hidden>
                ⌕
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder="Search bills, categories, notes…"
                aria-label="Search bills"
              />
            </label>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className={`premium-refresh ${refreshing ? 'is-refreshing' : ''}`}
              aria-label="Refresh"
              title="Refresh"
              disabled={refreshing}
              onClick={handleRefresh}
            >
              <svg className="premium-refresh-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M19.5 12a7.5 7.5 0 1 1-2.05-5.15" />
                <path d="M19.7 4.2v4.15h-4.15" />
              </svg>
            </button>

            <div className="notif-wrap" ref={notifRef}>
              <button
                type="button"
                className={`premium-bell ${notificationsOpen ? 'is-open' : ''} ${reminderCount > 0 ? 'has-alerts' : ''}`}
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
                onClick={onToggleNotifications}
              >
                <svg className="premium-bell-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 3.4a1.15 1.15 0 0 1 1.14 1.02 5.35 5.35 0 0 1 4.16 5.18v2.35c0 1.15.28 2.05.72 2.95.28.58.08 1.05-.42 1.05H6.4c-.5 0-.7-.47-.42-1.05.44-.9.72-1.8.72-2.95V9.6A5.35 5.35 0 0 1 10.86 4.42 1.15 1.15 0 0 1 12 3.4z" />
                  <path d="M9.7 16.15a2.3 2.3 0 0 0 4.6 0" />
                </svg>
                {reminderCount > 0 && (
                  <span className="top-badge">{reminderCount > 9 ? '9+' : reminderCount}</span>
                )}
              </button>

              {notificationsOpen && notificationPanel}
            </div>

            <button
              type="button"
              className="profile-avatar-btn"
              aria-label="Open My Profile"
              title={fullName}
              onClick={() => {
                if (notificationsOpen) onToggleNotifications();
                go('profile');
              }}
            >
              <span className="avatar avatar-profile">{initials}</span>
            </button>
          </div>
        </header>

        <main className="shell-content">{children}</main>
      </div>
    </div>
  );
}
