import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchMe, logout as logoutRequest, updateProfile } from './api/authApi';
import {
  clearAllNotifications,
  clearNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPrefs,
} from './api/notificationsApi';
import {
  createBill,
  deleteBill,
  fetchAnalytics,
  fetchBills,
  fetchSummary,
  markBillPaid,
  markBillUnpaid,
  updateBill,
} from './api/billsApi';
import { setUnauthorizedHandler } from './api/client';
import AppShell from './components/AppShell';
import AuthScreen from './components/AuthScreen';
import BillForm from './components/BillForm';
import BillList from './components/BillList';
import BillsPageSummary from './components/BillsPageSummary';
import CalendarView from './components/CalendarView';
import ConfirmDialog from './components/ConfirmDialog';
import NotificationCenter, { NotificationDetail } from './components/NotificationCenter';
import BackButton from './components/BackButton';
import DashboardFocusList from './components/DashboardFocusList';
import ExpenseAnalytics from './components/ExpenseAnalytics';
import PaymentHistory from './components/PaymentHistory';
import ProfilePage from './components/ProfilePage';
import RecentTransactions from './components/RecentTransactions';
import ReminderPanel from './components/ReminderPanel';
import SettingsPanel from './components/SettingsPanel';
import SummaryCards from './components/SummaryCards';
import Toast from './components/Toast';
import UpcomingPayments from './components/UpcomingPayments';
import { formatCurrency, formatDate, setActiveCurrency, setActiveDateFormat, setHideAmounts, toInputDate } from './constants';
import { NavigationProvider, useAppHistory } from './navigation';
import { hasBiometric } from './biometric';
import AppLock from './components/AppLock';
import {
  clearSessionUnlock,
  hasAppPin,
  isSessionUnlocked,
  loadCategories,
  loadPrefs,
  loadProfile,
  markSessionUnlocked,
  saveCategories,
  savePrefs,
  saveProfile,
} from './profileStore';

function getStoredTheme() {
  const saved = localStorage.getItem('billbuddy-theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function matchesSearch(bill, query) {
  if (!query) return true;
  const haystack = `${bill.title} ${bill.category} ${bill.note || ''} ${bill.displayStatus || ''} ${bill.reminderLabel || ''}`.toLowerCase();
  return haystack.includes(query);
}

function loadBillBundle(analyticsRange, customRange = null) {
  return Promise.all([
    fetchBills(),
    fetchSummary(),
    fetchAnalytics(analyticsRange, analyticsRange === 'custom' ? customRange : null),
  ]);
}

function inputDate(date) {
  const pad = (part) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function upsertBill(list, bill) {
  if (!bill?._id) return list;
  const rest = list.filter((item) => item._id !== bill._id);
  return [...rest, bill].sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
}

/** Keep dashboard totals in step when the saved bill is shown before a reload finishes. */
function summaryFromBills(bills, previous) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59, 999);
  const inSevenDays = new Date(today);
  inSevenDays.setDate(inSevenDays.getDate() + 7);
  const round = (value) => Math.round(value * 100) / 100;
  const sum = (items) => round(items.reduce((total, bill) => total + Number(bill.amount || 0), 0));
  const pending = bills.filter((bill) => bill.displayStatus === 'pending');
  const overdue = bills.filter((bill) => bill.displayStatus === 'overdue');
  const paid = bills.filter((bill) => bill.status === 'paid');
  const upcoming = bills.filter((bill) => {
    const due = new Date(bill.dueDate);
    return bill.status === 'pending' && due >= today && due <= inSevenDays;
  });
  const monthly = bills.filter((bill) => {
    const due = new Date(bill.dueDate);
    return due >= monthStart && due <= monthEnd;
  });

  return {
    byCategory: [],
    monthlyTrend: [],
    recentTransactions: [],
    reminders: [],
    ...(previous || {}),
    count: bills.length,
    totalAmount: sum(bills),
    pendingAmount: sum(pending),
    paidAmount: sum(paid),
    overdueAmount: sum(overdue),
    overdueCount: overdue.length,
    monthlyExpenses: sum(monthly),
    upcomingAmount: sum(upcoming),
    upcomingCount: upcoming.length,
    dueSoonCount: upcoming.length,
    upcomingPayments: upcoming.slice(0, 6),
  };
}

export default function App() {
  const nav = useAppHistory();
  const { screen } = nav;
  const view = nav.view;
  const [bills, setBills] = useState([]);
  const [calendarBills, setCalendarBills] = useState([]);
  const [summary, setSummary] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [analyticsRange, setAnalyticsRange] = useState('6m');
  const [customFrom, setCustomFrom] = useState(() => inputDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [customTo, setCustomTo] = useState(() => inputDate(new Date()));
  const [filterCategory, setFilterCategory] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [payingId, setPayingId] = useState(null);
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [dashboardFocus, setDashboardFocus] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [remindersOpen, setRemindersOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [theme, setTheme] = useState(getStoredTheme);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [noticeFilter, setNoticeFilter] = useState('all');
  const [notices, setNotices] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [openedNotice, setOpenedNotice] = useState(null);
  const [emailAvailable, setEmailAvailable] = useState(false);
  const [smsAvailable, setSmsAvailable] = useState(false);
  const notifiedIds = useRef(new Set());
  const noticesReady = useRef(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profile, setProfile] = useState(() => {
    const loaded = loadProfile();
    return saveProfile(loaded);
  });
  const [authUser, setAuthUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [resetToken] = useState(() => new URLSearchParams(window.location.search).get('reset') || '');
  const [prefs, setPrefs] = useState(() => {
    const initial = loadPrefs();
    setActiveCurrency(initial.currency || 'INR');
    setActiveDateFormat(initial.dateFormat);
    setHideAmounts(initial.hideAmounts);
    return initial;
  });
  const [categories, setCategories] = useState(() => loadCategories());
  const [sessionUnlocked, setSessionUnlocked] = useState(() => isSessionUnlocked());
  const [pendingLogout, setPendingLogout] = useState(false);
  const skipRangeFetch = useRef(true);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  function serverPrefsFrom(saved) {
    return {
      enabled: saved.remindersEnabled !== false,
      dueReminders: saved.dueReminders !== false,
      overdueReminders: saved.overdueNotifications !== false,
      paymentReminders: saved.paymentReminders !== false,
      subscriptionReminders: saved.subscriptionReminders !== false,
      emailEnabled: Boolean(saved.emailEnabled),
      smsEnabled: saved.smsEnabled !== false,
      reminderTime: saved.reminderTime || '09:00',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || saved.timezone || 'Asia/Kolkata',
    };
  }

  function applyServerPrefs(current, remote) {
    return savePrefs({
      ...current,
      remindersEnabled: remote.enabled !== false,
      dueReminders: remote.dueReminders !== false,
      overdueNotifications: remote.overdueReminders !== false,
      paymentReminders: remote.paymentReminders !== false,
      subscriptionReminders: remote.subscriptionReminders !== false,
      emailEnabled: Boolean(remote.emailEnabled),
      smsEnabled: remote.smsEnabled !== false,
      reminderTime: remote.reminderTime || '09:00',
      timezone: remote.timezone || current.timezone,
    });
  }

  function announceNotices(items) {
    const current = prefsRef.current;
    if (!current.browserNotifications || typeof Notification === 'undefined' || Notification.permission !== 'granted') {
      return;
    }
    if (!noticesReady.current) {
      items.forEach((item) => notifiedIds.current.add(item.id));
      noticesReady.current = true;
      return;
    }
    const fresh = items.filter((item) => !item.read && !notifiedIds.current.has(item.id));
    fresh.forEach((item) => notifiedIds.current.add(item.id));
    if (!fresh.length) return;
    if (fresh.length === 1) {
      const note = new Notification(fresh[0].title, { body: fresh[0].body });
      note.onclick = () => window.focus();
      return;
    }
    const note = new Notification('BillBuddy', { body: `${fresh.length} new bill reminders` });
    note.onclick = () => window.focus();
  }

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('billbuddy-theme', theme);
  }, [theme]);

  useEffect(() => {
    let active = true;
    setUnauthorizedHandler(() => {
      if (active) setAuthUser(null);
    });
    fetchMe()
      .then((user) => {
        if (!active) return;
        setAuthUser(user);
        setProfile(
          saveProfile({
            fullName: user.fullName,
            email: user.email,
            phone: user.phone,
            accountType: 'Personal Account',
          })
        );
      })
      .catch(() => {
        if (active) setAuthUser(null);
      })
      .finally(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
      setUnauthorizedHandler(null);
    };
  }, []);

  useEffect(() => {
    if (!authUser) {
      setNotices([]);
      setUnreadCount(0);
      noticesReady.current = false;
      notifiedIds.current.clear();
      return undefined;
    }

    let active = true;
    updateNotificationPrefs(serverPrefsFrom(prefsRef.current))
      .then((remote) => {
        if (!active) return;
        setEmailAvailable(Boolean(remote.emailAvailable));
        setSmsAvailable(Boolean(remote.smsAvailable));
        setPrefs(applyServerPrefs(prefsRef.current, remote));
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [authUser]);

  useEffect(() => {
    if (!authUser) return undefined;
    let active = true;

    async function pull() {
      try {
        const result = await fetchNotifications(noticeFilter);
        if (!active) return;
        setNotices(result.data || []);
        setUnreadCount(result.unreadCount || 0);
        announceNotices(result.data || []);
      } catch {
        /* the next check retries */
      }
    }

    pull();
    const timer = setInterval(pull, 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [authUser, noticeFilter]);

  setActiveCurrency(prefs.currency || 'INR');
  setActiveDateFormat(prefs.dateFormat);
  setHideAmounts(prefs.hideAmounts);

  function showSuccess(message) {
    setError('');
    setToast({ type: 'success', message });
  }

  function showError(message) {
    setError(message);
    setToast({ type: 'error', message });
  }

  const findBill = useCallback(
    (id) =>
      bills.find((item) => item._id === id) ||
      calendarBills.find((item) => item._id === id) ||
      summary?.recentTransactions?.find((item) => item._id === id) ||
      summary?.upcomingPayments?.find((item) => item._id === id) ||
      summary?.reminders?.find((item) => item._id === id),
    [bills, calendarBills, summary]
  );

  const billEditor =
    (screen.name === 'bill-new' || screen.name === 'bill-edit') && screen.parentView !== 'calendar';
  const editing = billEditor && screen.name === 'bill-edit' ? findBill(screen.billId) : null;

  const loadData = useCallback(async ({ silent = false } = {}) => {
    setLoading(true);
    setAnalyticsLoading(true);
    if (!silent) setError('');

    async function pull() {
      const [list, totals, insights] = await loadBillBundle(analyticsRange, { from: customFrom, to: customTo });
      setBills(list);
      setCalendarBills(list);
      setSummary(totals);
      setAnalytics(insights);
    }

    try {
      try {
        await pull();
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 700));
        await pull();
      }
      return true;
    } catch (err) {
      // Keep the last successful list. Wiping it makes a failed refresh look like every bill was deleted.
      if (!silent) showError(err.message || 'Failed to load bills');
      return false;
    } finally {
      setLoading(false);
      setAnalyticsLoading(false);
    }
  }, [analyticsRange, customFrom, customTo]);

  useEffect(() => {
    if (!authUser) return undefined;
    let active = true;
    (async () => {
      setLoading(true);
      setAnalyticsLoading(true);
      setError('');
      try {
        let list;
        let totals;
        let insights;
        try {
          [list, totals, insights] = await loadBillBundle(analyticsRange);
        } catch {
          await new Promise((resolve) => setTimeout(resolve, 700));
          if (!active) return;
          [list, totals, insights] = await loadBillBundle(analyticsRange);
        }
        if (!active) return;
        setBills(list);
        setCalendarBills(list);
        setSummary(totals);
        setAnalytics(insights);
      } catch (err) {
        if (!active) return;
        showError(err.message || 'Failed to load bills');
      } finally {
        if (active) {
          setLoading(false);
          setAnalyticsLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [authUser]);

  useEffect(() => {
    if (!authUser) return undefined;
    if (skipRangeFetch.current) {
      skipRangeFetch.current = false;
      return undefined;
    }

    let active = true;
    (async () => {
      setAnalyticsLoading(true);
      try {
        const insights = await fetchAnalytics(
          analyticsRange,
          analyticsRange === 'custom' ? { from: customFrom, to: customTo } : null
        );
        if (!active) return;
        setAnalytics(insights);
      } catch (err) {
        if (!active) return;
        showError(err.message || 'Failed to load analytics');
      } finally {
        if (active) setAnalyticsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [analyticsRange, customFrom, customTo]);

  function handleRangeChange(nextRange) {
    if (nextRange === analyticsRange) return;
    setAnalyticsRange(nextRange);
  }

  function handleCustomApply(from, to) {
    setCustomFrom(from);
    setCustomTo(to);
    setAnalyticsRange('custom');
  }

  function openAddBillForm() {
    setPendingDeleteId(null);
    nav.go({ name: 'bill-new', parentView: 'bills' });
  }

  function openEditBillForm(bill) {
    setPendingDeleteId(null);
    nav.go({ name: 'bill-edit', billId: bill._id, parentView: view === 'calendar' ? 'calendar' : 'bills' });
  }

  function closeBillForm() {
    nav.requestBack();
  }

  async function handleCreate(payload) {
    setSubmitting(true);
    setError('');
    try {
      const created = await createBill(payload);
      const next = upsertBill(calendarBills, created);
      setBills(next);
      setCalendarBills(next);
      nav.leave(true);
      const loaded = await loadData({ silent: true });
      if (!loaded) {
        setBills(next);
        setCalendarBills(next);
        setSummary((current) => summaryFromBills(next, current));
      }
      showSuccess(`“${payload.title}” was added successfully.`);
    } catch (err) {
      showError(err.message);
      throw err;
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdate(id, payload) {
    setSubmitting(true);
    setError('');
    try {
      await updateBill(id, payload);
      showSuccess(`“${payload.title}” was updated successfully.`);
      nav.leave(true);
      await loadData();
    } catch (err) {
      showError(err.message);
      throw err;
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMarkPaid(id) {
    const bill = findBill(id);

    setPayingId(id);
    setError('');
    try {
      await markBillPaid(id);
      showSuccess(
        bill?.recurrence && bill.recurrence !== 'none'
          ? `“${bill.title}” marked as paid. Next ${bill.recurrence} cycle scheduled.`
          : bill
            ? `“${bill.title}” marked as paid. Great — one less due date to worry about.`
            : 'Bill marked as paid successfully.'
      );
      if (screen.name === 'bill-edit' && String(screen.billId) === String(id)) {
        nav.leave(true);
      }
      setNotificationsOpen(false);
      await loadData();
    } catch (err) {
      showError(err.message);
    } finally {
      setPayingId(null);
    }
  }

  async function handleMarkUnpaid(id) {
    const bill = findBill(id);
    setPayingId(id);
    setError('');
    try {
      await markBillUnpaid(id);
      showSuccess(
        bill ? `“${bill.title}” marked as unpaid.` : 'Bill marked as unpaid.'
      );
      await loadData();
    } catch (err) {
      showError(err.message);
    } finally {
      setPayingId(null);
    }
  }

  async function handleAskDelete(id, confirmed = false) {
    if (!id) {
      setPendingDeleteId(null);
      return;
    }
    if (!confirmed) {
      setPendingDeleteId(id);
      return;
    }

    const bill = findBill(id);
    setDeletingId(id);
    setError('');
    try {
      await deleteBill(id);
      setPendingDeleteId(null);
      if (screen.name === 'bill-edit' && String(screen.billId) === String(id)) {
        nav.leave(true);
      }
      showSuccess(
        bill ? `“${bill.title}” was deleted successfully.` : 'Bill was deleted successfully.'
      );
      await loadData();
    } catch (err) {
      showError(err.message);
    } finally {
      setDeletingId(null);
    }
  }

  const query = searchQuery.trim().toLowerCase();
  const filteredBills = useMemo(
    () =>
      calendarBills.filter((bill) => {
        if (filterCategory && bill.category !== filterCategory) return false;
        if (filterStatus && bill.displayStatus !== filterStatus) return false;
        return matchesSearch(bill, query);
      }),
    [calendarBills, filterCategory, filterStatus, query]
  );
  const filteredCalendarBills = useMemo(
    () => calendarBills.filter((bill) => matchesSearch(bill, query)),
    [calendarBills, query]
  );
  const filteredReminders = useMemo(() => {
    let list = summary?.reminders || [];
    if (!prefs.remindersEnabled) return [];
    const lead = Number(prefs.reminderLeadDays) || 3;
    list = list.filter((item) => {
      if (item.reminderKind === 'overdue') return prefs.overdueNotifications !== false;
      if (item.daysUntilDue == null) return true;
      return item.daysUntilDue <= lead;
    });
    return list.filter((bill) => matchesSearch(bill, query));
  }, [summary, query, prefs.remindersEnabled, prefs.reminderLeadDays, prefs.overdueNotifications]);
  const filteredRecent = useMemo(
    () => (summary?.recentTransactions || []).filter((bill) => matchesSearch(bill, query)),
    [summary, query]
  );
  const filteredUpcoming = useMemo(
    () => (summary?.upcomingPayments || []).filter((bill) => matchesSearch(bill, query)),
    [summary, query]
  );

  const dashboardFocusBills = useMemo(() => {
    if (!dashboardFocus) return [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59, 999);
    const weekEnd = new Date(today);
    weekEnd.setDate(weekEnd.getDate() + 7);

    return calendarBills
      .filter((bill) => {
        const due = new Date(bill.dueDate);
        if (dashboardFocus === 'monthly') return due >= monthStart && due <= monthEnd;
        if (dashboardFocus === 'paid') return bill.status === 'paid';
        if (dashboardFocus === 'pending') return bill.displayStatus === 'pending';
        if (dashboardFocus === 'overdue') return bill.displayStatus === 'overdue';
        if (dashboardFocus === 'upcoming') {
          return bill.status === 'pending' && due >= today && due <= weekEnd;
        }
        return false;
      })
      .filter((bill) => matchesSearch(bill, query))
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
  }, [calendarBills, dashboardFocus, query]);

  const billToDelete = findBill(pendingDeleteId);

  const pageTitle = {
    dashboard: 'Dashboard',
    bills: 'All Bills',
    calendar: 'Calendar',
    analytics: 'Analytics',
    history: 'Payment History',
    settings: 'Settings',
    profile: 'My Profile',
    notice: 'Notification',
  }[view];

  async function handleSaveProfile(nextProfile) {
    const savedUser = await updateProfile({
      fullName: nextProfile.fullName,
      email: nextProfile.email,
      phone: nextProfile.phone,
    });
    const saved = saveProfile({
      fullName: savedUser.fullName,
      email: savedUser.email,
      phone: savedUser.phone,
      accountType: 'Personal Account',
    });
    setProfile(saved);
    setAuthUser(savedUser);
    nav.replace({ name: 'profile' });
    showSuccess('Profile saved successfully.');
  }

  async function handleSavePrefs(nextPrefs) {
    const saved = savePrefs(nextPrefs);
    setPrefs(saved);
    setActiveCurrency(saved.currency);
    setActiveDateFormat(saved.dateFormat);
    setHideAmounts(saved.hideAmounts);
    if (saved.appLockEnabled) {
      markSessionUnlocked();
      setSessionUnlocked(true);
    } else {
      clearSessionUnlock();
    }
    if (authUser) {
      try {
        const remote = await updateNotificationPrefs(serverPrefsFrom(saved));
        setEmailAvailable(Boolean(remote.emailAvailable));
        setSmsAvailable(Boolean(remote.smsAvailable));
      } catch (err) {
        showError(err.message);
      }
    }
    return saved;
  }

  async function refreshNotices(filter = noticeFilter) {
    const result = await fetchNotifications(filter);
    setNotices(result.data || []);
    setUnreadCount(result.unreadCount || 0);
    return result;
  }

  async function handleOpenNotice(item) {
    try {
      if (!item.read) await markNotificationRead(item.id);
      setNotificationsOpen(false);
      await refreshNotices();
    } catch (err) {
      showError(err.message);
    }
    setOpenedNotice({ ...item, read: true });
    nav.go({ name: 'notice', noticeId: item.id, parentView: view });
  }

  async function handleClearNotice(id) {
    try {
      await clearNotification(id);
      await refreshNotices();
    } catch (err) {
      showError(err.message);
    }
  }

  async function handleMarkAllNotices() {
    try {
      await markAllNotificationsRead();
      await refreshNotices();
    } catch (err) {
      showError(err.message);
    }
  }

  async function handleClearAllNotices() {
    try {
      await clearAllNotifications();
      await refreshNotices();
    } catch (err) {
      showError(err.message);
    }
  }

  function handleSaveCategories(nextCategories) {
    const saved = saveCategories(nextCategories);
    setCategories(saved);
    return saved;
  }

  async function handleRenameCategory(from, to) {
    const affected = calendarBills.filter((bill) => bill.category === from);
    for (const bill of affected) {
      await updateBill(bill._id, { category: to });
    }
    if (affected.length) await loadData();
  }

  async function handleRestore(payload) {
    if (payload.profile) handleSaveProfile(payload.profile);
    if (Array.isArray(payload.categories)) handleSaveCategories(payload.categories);
    if (payload.prefs) {
      const { appLockEnabled, biometricEnabled, ...rest } = payload.prefs;
      handleSavePrefs({ ...rest, appLockEnabled: false, biometricEnabled: false });
    }
    const seen = new Set(
      calendarBills.map((bill) => `${bill.title}|${Number(bill.amount)}|${toInputDate(bill.dueDate)}`)
    );
    let imported = 0;
    for (const bill of payload.bills || []) {
      const due = toInputDate(bill.dueDate);
      const key = `${bill.title}|${Number(bill.amount)}|${due}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await createBill({
        title: bill.title,
        amount: Number(bill.amount),
        category: bill.category,
        dueDate: due,
        note: bill.note || '',
        recurrence: bill.recurrence || 'none',
        status: bill.status === 'paid' ? 'paid' : 'pending',
      });
      imported += 1;
    }
    await loadData();
    showSuccess(
      imported
        ? `Backup restored. ${imported} new bill${imported === 1 ? '' : 's'} added.`
        : 'Backup restored. Settings updated, and no new bills were needed.'
    );
  }

  async function confirmLogout() {
    setPendingLogout(false);
    setNotificationsOpen(false);
    setSidebarOpen(false);
    try {
      await logoutRequest();
    } catch {
      /* the cookie is cleared when the request succeeds; local state still ends the session */
    }
    setAuthUser(null);
    setBills([]);
    setCalendarBills([]);
    setSummary(null);
    setAnalytics(null);
    nav.replace({ name: 'dashboard' });
  }

  function applyAuthenticatedUser(user) {
    setAuthUser(user);
    setProfile(
      saveProfile({
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        accountType: 'Personal Account',
      })
    );
  }

  const shellReminders = prefs.remindersEnabled ? filteredReminders : [];
  const locked = Boolean(prefs.appLockEnabled && hasAppPin() && !sessionUnlocked);

  if (!authChecked) {
    return (
      <main className="auth-screen">
        <p className="auth-tagline">Opening BillBuddy…</p>
      </main>
    );
  }

  if (!authUser) {
    return <AuthScreen resetToken={resetToken} onAuthenticated={applyAuthenticatedUser} />;
  }

  if (locked) {
    return (
      <AppLock
        biometric={Boolean(prefs.biometricEnabled && hasBiometric())}
        onUnlock={() => {
          markSessionUnlocked();
          setSessionUnlocked(true);
        }}
      />
    );
  }

  return (
    <NavigationProvider value={nav}>
    <>
      <Toast
        message={toast?.message}
        type={toast?.type || 'success'}
        onClose={() => setToast(null)}
      />

      <AppShell
        view={view}
        onNavigate={(next) => {
          setNotificationsOpen(false);
          nav.go({ name: next });
        }}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        reminders={shellReminders}
        unreadCount={unreadCount}
        notificationsOpen={notificationsOpen}
        onToggleNotifications={() => setNotificationsOpen((prev) => !prev)}
        onRefresh={async () => {
          await Promise.all([
            loadData(),
            refreshNotices().catch((err) => showError(err.message)),
          ]);
        }}
        notificationPanel={
          <NotificationCenter
            items={notices}
            filter={noticeFilter}
            unreadCount={unreadCount}
            onFilter={setNoticeFilter}
            onOpen={handleOpenNotice}
            onClear={handleClearNotice}
            onMarkAllRead={handleMarkAllNotices}
            onClearAll={handleClearAllNotices}
          />
        }
        sidebarOpen={sidebarOpen}
        onToggleSidebar={setSidebarOpen}
        profile={profile}
      >
        {view !== 'bills' && (
          <div className="content-header fade-in">
            <div>
              {(view === 'profile' || view === 'notice') && <BackButton onClick={nav.requestBack} />}
              <p className="eyebrow">BillBuddy</p>
              <h1>{pageTitle}</h1>
              <p className="lede">
                {view === 'dashboard' && 'Overview of spending, reminders, and upcoming payments.'}
                {view === 'calendar' && 'See due dates on a monthly calendar and act on them.'}
                {view === 'analytics' && 'Understand trends with live charts from your bill data.'}
                {view === 'history' && 'A clean ledger of every payment you have recorded.'}
                {view === 'settings' && 'Reminders, privacy, categories, and how BillBuddy looks.'}
                {view === 'profile' && 'Name, email, and your saved preferences.'}
                {view === 'notice' && 'Details for this reminder.'}
              </p>
            </div>
          </div>
        )}

        {error && view !== 'settings' && view !== 'profile' && (
          <div className="banner banner-error fade-in" role="alert">
            {error}
          </div>
        )}

        {view === 'dashboard' && (
          <div className="fade-in stack-lg">
            <SummaryCards
              summary={summary}
              loading={loading}
              activeKey={dashboardFocus}
              visibleCards={prefs.dashboardCards}
              onSelect={(key) => setDashboardFocus((current) => (current === key ? '' : key))}
            />

            {dashboardFocus && prefs.dashboardCards?.[dashboardFocus] !== false && (
              <DashboardFocusList focus={dashboardFocus} bills={dashboardFocusBills} />
            )}

            <ReminderPanel
              reminders={shellReminders}
              loading={loading}
              onMarkPaid={handleMarkPaid}
              payingId={payingId}
              open={remindersOpen && prefs.remindersEnabled}
              onToggle={() => setRemindersOpen((prev) => !prev)}
            />

            <div className="dashboard-grid dashboard-grid-feeds">
              <RecentTransactions items={filteredRecent} loading={loading} />
              <UpcomingPayments
                items={filteredUpcoming}
                loading={loading}
                onMarkPaid={handleMarkPaid}
                payingId={payingId}
              />
            </div>
          </div>
        )}

        {view === 'bills' && (
          <section className="bills-page fade-in">
            <header className="bills-page-header">
              <div className="bills-page-heading">
                <p className="eyebrow">BillBuddy</p>
                <h1>All Bills</h1>
                <p className="lede">Manage and track all your payments in one place.</p>
              </div>
              <button type="button" className="btn btn-primary bills-add-btn" onClick={openAddBillForm}>
                + Add New Bill
              </button>
            </header>

            <BillsPageSummary
              bills={calendarBills}
              loading={loading}
              activeStatus={filterStatus}
              onSelect={(status) => {
                setFilterStatus(status);
                setFilterCategory('');
              }}
            />

            <BillList
              bills={filteredBills}
              loading={loading}
              filterCategory={filterCategory}
              filterStatus={filterStatus}
              onFilterCategoryChange={setFilterCategory}
              onFilterStatusChange={setFilterStatus}
              onEdit={openEditBillForm}
              onAskDelete={handleAskDelete}
              onMarkPaid={handleMarkPaid}
              onMarkUnpaid={handleMarkUnpaid}
              deletingId={deletingId}
              payingId={payingId}
              categories={categories}
            />

            {billEditor && (
              <div
                className="modal-backdrop bill-form-modal"
                role="presentation"
                onClick={closeBillForm}
              >
                <div
                  className="bill-form-modal-dialog"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="bill-form-title"
                  onClick={(event) => event.stopPropagation()}
                >
                  {screen.name === 'bill-edit' && !editing ? (
                    <div className="panel bill-form-modal-panel">
                      <BackButton onClick={closeBillForm} />
                      <h2 id="bill-form-title">Edit bill</h2>
                      <p className="muted">{loading ? 'Opening bill…' : 'That bill is no longer available.'}</p>
                    </div>
                  ) : (
                    <BillForm
                      variant="modal"
                      initialValue={editing}
                      categories={categories}
                      defaultRecurrence={prefs.defaultRecurrence}
                      onSubmit={editing ? handleUpdate : handleCreate}
                      onCancel={closeBillForm}
                      submitting={submitting}
                    />
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        {view === 'calendar' && (
          <div className="fade-in">
            <CalendarView
              bills={filteredCalendarBills}
              loading={loading}
              submitting={submitting}
              payingId={payingId}
              onCreate={handleCreate}
              onUpdate={handleUpdate}
              onMarkPaid={handleMarkPaid}
              onAskDelete={handleAskDelete}
              weekStartsOn={prefs.weekStartsOn}
              categories={categories}
              defaultRecurrence={prefs.defaultRecurrence}
            />
          </div>
        )}

        {view === 'analytics' && (
          <div className="fade-in">
            <ExpenseAnalytics
              analytics={analytics}
              loading={analyticsLoading}
              range={analyticsRange}
              customFrom={customFrom}
              customTo={customTo}
              onRangeChange={handleRangeChange}
              onCustomApply={handleCustomApply}
            />
          </div>
        )}

        {view === 'history' && (
          <div className="fade-in">
            <PaymentHistory bills={calendarBills} loading={loading} searchQuery={searchQuery} />
          </div>
        )}

        {view === 'settings' && (
          <div className="fade-in">
            <SettingsPanel
              theme={theme}
              prefs={prefs}
              profile={profile}
              categories={categories}
              bills={calendarBills}
              onThemeChange={(next) => setTheme(next)}
              onSavePrefs={handleSavePrefs}
              subpage={screen.name === 'category' || screen.name === 'pin' ? screen : null}
              onOpenProfile={() => nav.go({ name: 'profile' })}
              onSaveCategories={handleSaveCategories}
              onRenameCategory={handleRenameCategory}
              onRestore={handleRestore}
              emailAvailable={emailAvailable}
              smsAvailable={smsAvailable}
            />
          </div>
        )}

        {view === 'notice' && (
          <div className="fade-in">
            <NotificationDetail
              item={
                notices.find((item) => String(item.id) === String(screen.noticeId)) ||
                (openedNotice && String(openedNotice.id) === String(screen.noticeId) ? openedNotice : null)
              }
              onOpenBill={() => {
                const item =
                  notices.find((entry) => String(entry.id) === String(screen.noticeId)) || openedNotice;
                const bill = item?.billId ? findBill(item.billId) : null;
                if (!bill) {
                  showError('That bill is no longer available.');
                  return;
                }
                nav.go({ name: 'bill-edit', billId: bill._id, parentView: 'bills' });
              }}
            />
          </div>
        )}

        {view === 'profile' && (
          <div className="fade-in">
            <ProfilePage
              profile={profile}
              prefs={prefs}
              editing={screen.name === 'profile-edit'}
              onBeginEdit={() => nav.go({ name: 'profile-edit' })}
              onSaveProfile={handleSaveProfile}
              onSavePrefs={handleSavePrefs}
              onRequestLogout={() => setPendingLogout(true)}
            />
          </div>
        )}
      </AppShell>

      <ConfirmDialog
        open={Boolean(billToDelete)}
        title="Confirm delete"
        billName={billToDelete?.title}
        message={
          billToDelete
            ? `You are about to permanently delete “${billToDelete.title}” (${formatCurrency(billToDelete.amount)}, ${billToDelete.category}, due ${formatDate(billToDelete.dueDate)}). This cannot be undone.`
            : ''
        }
        confirmLabel="Yes, delete permanently"
        cancelLabel="No, keep it"
        tone="danger"
        busy={deletingId === billToDelete?._id}
        onConfirm={() => handleAskDelete(billToDelete._id, true)}
        onCancel={() => handleAskDelete(null)}
      />

      <ConfirmDialog
        open={pendingLogout}
        title="Log out"
        message="Are you sure you want to log out?"
        confirmLabel="Log out"
        cancelLabel="Cancel"
        tone="danger"
        onConfirm={confirmLogout}
        onCancel={() => setPendingLogout(false)}
      />

      <ConfirmDialog
        open={nav.leaveOpen}
        title="Discard unsaved changes?"
        message="You have changes that are not saved yet. Leave this page without saving?"
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        tone="danger"
        onConfirm={nav.confirmLeave}
        onCancel={nav.cancelLeave}
      />
    </>
    </NavigationProvider>
  );
}
