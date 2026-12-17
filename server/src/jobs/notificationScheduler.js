import { syncAllNotifications } from '../services/notifications.js';

const EVERY_MS = 5 * 60 * 1000;

export function startNotificationScheduler() {
  const run = () => {
    syncAllNotifications().catch((error) => {
      console.error('Notification sync failed:', error.message);
    });
  };

  run();
  const timer = setInterval(run, EVERY_MS);
  if (typeof timer.unref === 'function') timer.unref();
  return timer;
}
