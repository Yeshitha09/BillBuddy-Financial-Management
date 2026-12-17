import { createContext, createElement, useCallback, useContext, useEffect, useRef, useState } from 'react';

const APP = 'billbuddy';
const MAIN = new Set(['dashboard', 'bills', 'calendar', 'analytics', 'history', 'settings']);

const memory = new Map();

const NavContext = createContext(null);

export function NavigationProvider({ value, children }) {
  return createElement(NavContext.Provider, { value }, children);
}

export function useNavigation() {
  return useContext(NavContext);
}

export function useNavGuard(isDirty) {
  const nav = useContext(NavContext);
  const dirtyRef = useRef(isDirty);
  dirtyRef.current = isDirty;

  useEffect(() => {
    if (!nav) return undefined;
    return nav.registerGuard(() => dirtyRef.current);
  }, [nav]);
}

export function parentScreen(screen) {
  switch (screen?.name) {
    case 'profile-edit':
      return { name: 'profile' };
    case 'profile':
      return { name: 'settings' };
    case 'bill-new':
    case 'bill-edit':
      return { name: screen.parentView === 'calendar' ? 'calendar' : 'bills' };
    case 'notice':
      return { name: MAIN.has(screen.parentView) ? screen.parentView : 'dashboard' };
    case 'category':
    case 'pin':
      return { name: 'settings' };
    default:
      return { name: 'dashboard' };
  }
}

export function viewFor(screen) {
  if (!screen) return 'dashboard';
  if (screen.name === 'profile' || screen.name === 'profile-edit') return 'profile';
  if (screen.name === 'notice') return 'notice';
  if (screen.name === 'bill-new' || screen.name === 'bill-edit') {
    return screen.parentView === 'calendar' ? 'calendar' : 'bills';
  }
  if (screen.name === 'category' || screen.name === 'pin') return 'settings';
  if (MAIN.has(screen.name)) return screen.name;
  return 'dashboard';
}

export function pathFor(screen) {
  switch (screen?.name) {
    case 'bills':
      return '/bills';
    case 'calendar':
      return '/calendar';
    case 'analytics':
      return '/analytics';
    case 'history':
      return '/history';
    case 'settings':
      return '/settings';
    case 'profile':
      return '/profile';
    case 'profile-edit':
      return '/profile/edit';
    case 'bill-new':
      return screen.parentView === 'calendar' ? '/calendar/new' : '/bills/new';
    case 'bill-edit':
      return `/bills/${encodeURIComponent(screen.billId)}/edit`;
    case 'notice':
      return `/notifications/${encodeURIComponent(screen.noticeId)}`;
    case 'category':
      return !screen.categoryId || screen.categoryId === 'new'
        ? '/settings/categories/new'
        : `/settings/categories/${encodeURIComponent(screen.categoryId)}`;
    case 'pin':
      return screen.pinMode === 'disable' ? '/settings/lock/disable' : '/settings/lock';
    default:
      return '/';
  }
}

export function screenFromPath(pathname) {
  const path = decodeURIComponent(String(pathname || '/')).replace(/\/+$/, '') || '/';
  if (path === '/' || path === '/dashboard') return { name: 'dashboard' };
  if (path === '/bills') return { name: 'bills' };
  if (path === '/bills/new') return { name: 'bill-new', parentView: 'bills' };
  if (path === '/calendar') return { name: 'calendar' };
  if (path === '/calendar/new') return { name: 'bill-new', parentView: 'calendar' };
  if (path === '/analytics') return { name: 'analytics' };
  if (path === '/history') return { name: 'history' };
  if (path === '/settings') return { name: 'settings' };
  if (path === '/settings/categories/new') return { name: 'category', categoryId: 'new' };
  if (path === '/settings/lock') return { name: 'pin', pinMode: 'create' };
  if (path === '/settings/lock/disable') return { name: 'pin', pinMode: 'disable' };
  if (path === '/profile') return { name: 'profile' };
  if (path === '/profile/edit') return { name: 'profile-edit' };

  const billEdit = path.match(/^\/bills\/([^/]+)\/edit$/);
  if (billEdit) return { name: 'bill-edit', billId: billEdit[1], parentView: 'bills' };

  const notice = path.match(/^\/notifications\/([^/]+)$/);
  if (notice) return { name: 'notice', noticeId: notice[1], parentView: 'dashboard' };

  const category = path.match(/^\/settings\/categories\/([^/]+)$/);
  if (category) return { name: 'category', categoryId: category[1] };

  return { name: 'dashboard' };
}

function sameScreen(a, b) {
  if (!a || !b) return false;
  return pathFor(a) === pathFor(b) && (a.parentView || '') === (b.parentView || '');
}

export function useAppHistory() {
  const [screen, setScreen] = useState(() => screenFromPath(window.location.pathname));
  const [leaveOpen, setLeaveOpen] = useState(false);
  const indexRef = useRef(history.state?.app === APP ? history.state.index : 0);
  const guardRef = useRef(null);
  const skipPop = useRef(false);
  const allowPop = useRef(false);
  const pendingRef = useRef(null);
  const screenRef = useRef(screen);
  screenRef.current = screen;

  const apply = useCallback((next, index) => {
    indexRef.current = index;
    screenRef.current = next;
    memory.set(index, next);
    setScreen(next);
  }, []);

  useEffect(() => {
    const fromHistory = history.state?.app === APP;
    const initial = fromHistory ? history.state.screen : screenFromPath(window.location.pathname);
    const index = fromHistory ? history.state.index : 0;
    memory.set(index, initial);
    indexRef.current = index;
    if (!fromHistory) {
      const search = window.location.search || '';
      history.replaceState({ app: APP, index: 0, screen: initial }, '', pathFor(initial) + search);
    }
    setScreen(initial);

    function onPop(event) {
      if (skipPop.current) {
        skipPop.current = false;
        return;
      }
      const state = event.state?.app === APP ? event.state : null;
      if (!state) return;

      const next = memory.get(state.index) || state.screen;
      const forced = allowPop.current;
      allowPop.current = false;
      if (!forced && guardRef.current?.()) {
        const goingBack = state.index < indexRef.current;
        pendingRef.current = { type: 'history', delta: goingBack ? -1 : 1 };
        skipPop.current = true;
        history.go(goingBack ? 1 : -1);
        setLeaveOpen(true);
        return;
      }
      apply(next, state.index);
    }

    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [apply]);

  const commit = useCallback(
    (next, mode) => {
      if (mode !== 'replace' && sameScreen(screenRef.current, next)) return;
      let index = indexRef.current;
      if (mode === 'replace') {
        memory.set(index, next);
        history.replaceState({ app: APP, index, screen: next }, '', pathFor(next));
      } else {
        index += 1;
        memory.set(index, next);
        history.pushState({ app: APP, index, screen: next }, '', pathFor(next));
      }
      apply(next, index);
    },
    [apply]
  );

  const performBack = useCallback(() => {
    if (indexRef.current > 0) {
      history.back();
      return;
    }
    allowPop.current = false;
    commit(parentScreen(screenRef.current), 'push');
  }, [commit]);

  const go = useCallback(
    (next) => {
      if (sameScreen(screenRef.current, next)) return;
      if (guardRef.current?.()) {
        pendingRef.current = { type: 'push', screen: next };
        setLeaveOpen(true);
        return;
      }
      commit(next, 'push');
    },
    [commit]
  );

  const requestBack = useCallback(() => {
    if (guardRef.current?.()) {
      pendingRef.current = { type: 'back' };
      setLeaveOpen(true);
      return;
    }
    performBack();
  }, [performBack]);

  const leave = useCallback(
    (force = false) => {
      if (!force && guardRef.current?.()) {
        pendingRef.current = { type: 'back' };
        setLeaveOpen(true);
        return;
      }
      guardRef.current = null;
      if (indexRef.current > 0) allowPop.current = true;
      performBack();
    },
    [performBack]
  );

  const confirmLeave = useCallback(() => {
    const pending = pendingRef.current;
    pendingRef.current = null;
    setLeaveOpen(false);
    guardRef.current = null;
    if (!pending || pending.type === 'back') {
      if (indexRef.current > 0) allowPop.current = true;
      performBack();
      return;
    }
    if (pending.type === 'push') {
      commit(pending.screen, 'push');
      return;
    }
    allowPop.current = true;
    history.go(pending.delta);
  }, [commit, performBack]);

  const cancelLeave = useCallback(() => {
    pendingRef.current = null;
    setLeaveOpen(false);
  }, []);

  const registerGuard = useCallback((fn) => {
    guardRef.current = fn;
    return () => {
      if (guardRef.current === fn) guardRef.current = null;
    };
  }, []);

  return {
    screen,
    view: viewFor(screen),
    leaveOpen,
    go,
    replace: (next) => commit(next, 'replace'),
    requestBack,
    leave,
    confirmLeave,
    cancelLeave,
    registerGuard,
  };
}
