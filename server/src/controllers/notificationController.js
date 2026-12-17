import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import {
  normalizeNotificationPrefs,
  publicNotification,
  syncNotificationsForUser,
} from '../services/notifications.js';
import { smsConfigured } from '../services/sms.js';

const FILTERS = {
  unread: { readAt: null },
  payments: { kind: { $in: ['payment', 'upcoming', 'due_today', 'subscription'] } },
  upcoming: { kind: { $in: ['upcoming', 'due_today', 'subscription'] } },
  overdue: { kind: 'overdue' },
  system: { kind: 'system' },
};

export const listNotifications = asyncHandler(async (req, res) => {
  await syncNotificationsForUser(req.user._id).catch((error) => {
    console.error('Notification sync failed:', error.message);
  });

  const filter = String(req.query.filter || 'all');
  const history = filter === 'history';
  const query = { user: req.user._id, clearedAt: history ? { $ne: null } : null };
  if (!history && FILTERS[filter]) Object.assign(query, FILTERS[history ? 'all' : filter]);

  const [items, unreadCount] = await Promise.all([
    Notification.find(query).sort({ createdAt: -1 }).limit(80),
    Notification.countDocuments({ user: req.user._id, clearedAt: null, readAt: null }),
  ]);

  res.status(200).json({
    success: true,
    unreadCount,
    data: items.map(publicNotification),
  });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid ID format' });
  }
  const item = await Notification.findOne({ _id: req.params.id, user: req.user._id });
  if (!item) return res.status(404).json({ success: false, message: 'Notification not found' });
  if (!item.readAt) {
    item.readAt = new Date();
    await item.save();
  }
  res.status(200).json({ success: true, data: publicNotification(item) });
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { user: req.user._id, clearedAt: null, readAt: null },
    { $set: { readAt: new Date() } }
  );
  res.status(200).json({ success: true, message: 'All notifications marked as read.' });
});

export const clearNotification = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid ID format' });
  }
  const item = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { $set: { clearedAt: new Date(), readAt: new Date() } },
    { new: true }
  );
  if (!item) return res.status(404).json({ success: false, message: 'Notification not found' });
  res.status(200).json({ success: true, data: publicNotification(item) });
});

export const clearAllNotifications = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { user: req.user._id, clearedAt: null },
    { $set: { clearedAt: new Date(), readAt: new Date() } }
  );
  res.status(200).json({ success: true, message: 'Notifications cleared.' });
});

export const getNotificationPrefs = asyncHandler(async (req, res) => {
  const prefs = normalizeNotificationPrefs(req.user.notificationPrefs);
  res.status(200).json({
    success: true,
    data: {
      ...prefs,
      emailAvailable: Boolean(env.SMTP_HOST),
      smsAvailable: smsConfigured(),
    },
  });
});

export const updateNotificationPrefs = asyncHandler(async (req, res) => {
  const current = normalizeNotificationPrefs(req.user.notificationPrefs);
  const next = normalizeNotificationPrefs({ ...current, ...req.body });
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { notificationPrefs: next },
    { new: true }
  );
  res.status(200).json({
    success: true,
    data: {
      ...normalizeNotificationPrefs(user.notificationPrefs),
      emailAvailable: Boolean(env.SMTP_HOST),
      smsAvailable: smsConfigured(),
    },
  });
});
