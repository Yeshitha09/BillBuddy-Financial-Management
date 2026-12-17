import axios from 'axios';

function apiBaseUrl() {
  const configured = import.meta.env.VITE_API_URL?.trim().replace(/\/$/, '');
  if (!configured) return '/api';
  return configured.endsWith('/api') ? configured : `${configured}/api`;
}

export const api = axios.create({
  baseURL: apiBaseUrl(),
  headers: { 'Content-Type': 'application/json' },
  // A free Render service can take longer than 8 seconds to wake up.
  timeout: import.meta.env.VITE_API_URL ? 60000 : 8000,
  withCredentials: true,
});

let onUnauthorized = null;

export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

export function getErrorMessage(error) {
  if (error.response?.data?.message) {
    const details = error.response.data.errors
      ?.map((item) => item.message)
      .filter(Boolean)
      .join(' · ');
    return details ? `${error.response.data.message}: ${details}` : error.response.data.message;
  }
  if (error.code === 'ERR_NETWORK' || error.code === 'ECONNABORTED') {
    return 'Cannot reach BillBuddy right now. Wait a second and try again. Saved bills stay in your account.';
  }
  if (error.response?.status >= 500) {
    return 'The server could not finish that request. Your bills were not deleted. Wait a second and try again.';
  }
  return error.message || 'Something went wrong';
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    const status = error.response?.status;
    if (status === 401 && !url.includes('/auth/login') && !url.includes('/auth/signup')) {
      onUnauthorized?.();
    }
    return Promise.reject(error);
  }
);
