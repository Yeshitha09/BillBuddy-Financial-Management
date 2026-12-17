import { Router } from 'express';
import {
  clearAllNotifications,
  clearNotification,
  getNotificationPrefs,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPrefs,
} from '../controllers/notificationController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validateBody } from '../middleware/validate.js';
import { notificationPrefsSchema } from '../validators/notificationValidators.js';

const router = Router();

router.use(requireAuth);

router.get('/', listNotifications);
router.get('/prefs', getNotificationPrefs);
router.put('/prefs', validateBody(notificationPrefsSchema), updateNotificationPrefs);
router.post('/read-all', markAllNotificationsRead);
router.delete('/', clearAllNotifications);
router.patch('/:id/read', markNotificationRead);
router.delete('/:id', clearNotification);

export default router;
