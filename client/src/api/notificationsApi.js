import { api, getErrorMessage } from './client';

async function request(call) {
  try {
    const { data } = await call();
    return data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export function fetchNotifications(filter = 'all') {
  return request(() => api.get('/notifications', { params: { filter } }));
}

export function markNotificationRead(id) {
  return request(() => api.patch(`/notifications/${id}/read`));
}

export function markAllNotificationsRead() {
  return request(() => api.post('/notifications/read-all'));
}

export function clearNotification(id) {
  return request(() => api.delete(`/notifications/${id}`));
}

export function clearAllNotifications() {
  return request(() => api.delete('/notifications'));
}

export function fetchNotificationPrefs() {
  return request(() => api.get('/notifications/prefs')).then((data) => data.data);
}

export function updateNotificationPrefs(payload) {
  return request(() => api.put('/notifications/prefs', payload)).then((data) => data.data);
}
