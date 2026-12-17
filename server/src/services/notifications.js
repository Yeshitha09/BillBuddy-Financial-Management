import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { Bill } from '../models/Bill.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { sendSms, smsConfigured } from './sms.js';

const MILESTONES = [7, 3, 1, 0];
const REMINDER_KINDS = ['upcoming', 'due_today', 'overdue', 'subscription'];

export function defaultNotificationPrefs() {
  return {
    enabled: true,
    dueReminders: true,
    overdueReminders: true,
    paymentReminders: true,
    subscriptionReminders: true,
    emailEnabled: false,
    smsEnabled: true,
    reminderTime: '09:00',
    timezone: 'Asia/Kolkata',
  };
}

export function normalizeNotificationPrefs(raw = {}) {
  const base = defaultNotificationPrefs();
  const time = String(raw.reminderTime || base.reminderTime);
  const timezone = String(raw.timezone || base.timezone);
  let zone = base.timezone;
  try {
    Intl.DateTimeFormat('en-IN', { timeZone: timezone }).format(new Date());
    zone = timezone;
  } catch {
    zone = base.timezone;
  }
  return {
    enabled: raw.enabled !== false,
    dueReminders: raw.dueReminders !== false,
    overdueReminders: raw.overdueReminders !== false,
    paymentReminders: raw.paymentReminders !== false,
    subscriptionReminders: raw.subscriptionReminders !== false,
    emailEnabled: Boolean(raw.emailEnabled),
    smsEnabled: raw.smsEnabled !== false,
    reminderTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : base.reminderTime,
    timezone: zone,
  };
}

function zonedParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]));
}

export function calendarKey(date, timeZone) {
  const parts = zonedParts(date, timeZone);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function daysUntil(dueDate, timeZone, now = new Date()) {
  const dueKey = calendarKey(dueDate, timeZone);
  const todayKey = calendarKey(now, timeZone);
  const dueUtc = Date.parse(`${dueKey}T00:00:00Z`);
  const todayUtc = Date.parse(`${todayKey}T00:00:00Z`);
  return Math.round((dueUtc - todayUtc) / 86400000);
}

function minutesNow(now, timeZone) {
  const parts = zonedParts(now, timeZone);
  return Number(parts.hour) * 60 + Number(parts.minute);
}

function reminderMinutes(reminderTime) {
  const [hour, minute] = reminderTime.split(':').map(Number);
  return hour * 60 + minute;
}

function rupees(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

function isSubscription(bill) {
  return String(bill.category || '').toLowerCase() === 'subscription';
}

function isCreditCard(bill) {
  const text = `${bill.title} ${bill.category}`.toLowerCase();
  return text.includes('credit card') || text.includes('credit-card');
}

function describeDue(bill, days) {
  const title = bill.title;
  const recurring = bill.recurrence && bill.recurrence !== 'none';
  const subscription = isSubscription(bill);
  if (days === 0) {
    if (subscription) return { title: `${title} renews today`, body: `Today’s charge is ${rupees(bill.amount)}.` };
    if (isCreditCard(bill)) return { title: `${title} is due today`, body: `Credit card payment of ${rupees(bill.amount)} is due today.` };
    return { title: `${title} is due today`, body: `${rupees(bill.amount)} is due today.` };
  }
  const when = days === 1 ? 'tomorrow' : `in ${days} days`;
  if (subscription) {
    return {
      title: `${title} renews ${when}`,
      body: `Upcoming subscription charge of ${rupees(bill.amount)}.`,
    };
  }
  if (isCreditCard(bill)) {
    return {
      title: `${title} payment ${when}`,
      body: `Credit card payment of ${rupees(bill.amount)} is coming up.`,
    };
  }
  if (recurring) {
    return {
      title: `${title} is due ${when}`,
      body: `Recurring ${bill.recurrence} payment of ${rupees(bill.amount)}.`,
    };
  }
  const category = String(bill.category || 'bill').toLowerCase();
  return {
    title: `${title} is due ${when}`,
    body: `${category.charAt(0).toUpperCase()}${category.slice(1)} bill of ${rupees(bill.amount)}.`,
  };
}

function describeOverdue(bill, daysLate) {
  const late = daysLate === 1 ? '1 day overdue' : `${daysLate} days overdue`;
  return {
    title: `OVERDUE · ${bill.title}`,
    body: `${late} · ${rupees(bill.amount)} is still unpaid.`,
  };
}

async function insertNotification(user, draft, prefs) {
  const existing = await Notification.findOne({ user: user._id, dedupeKey: draft.dedupeKey }).select('_id');
  if (existing) return null;
  try {
    const doc = await Notification.create({
      user: user._id,
      bill: draft.billId || null,
      dedupeKey: draft.dedupeKey,
      kind: draft.kind,
      title: draft.title,
      body: draft.body,
    });
    if (prefs.emailEnabled && env.SMTP_HOST && user.email) {
      await sendNotificationEmail(user, doc).catch((error) => {
        console.error('Notification email failed:', error.message);
      });
    }
    await textNotification(user, doc, prefs);
    return doc;
  } catch (error) {
    if (error.code === 11000) return null;
    throw error;
  }
}

const SMS_RETRY_MS = 6 * 60 * 60 * 1000;

async function textNotification(user, notification, prefs) {
  if (!prefs.enabled || !prefs.smsEnabled || !smsConfigured() || !user.phone) return;
  if (notification.smsSentAt) return;
  if (notification.smsAttemptAt && Date.now() - new Date(notification.smsAttemptAt).getTime() < SMS_RETRY_MS) {
    return;
  }
  const sent = await sendSms(user.phone, `BillBuddy: ${notification.title}. ${notification.body}`).catch((error) => {
    console.error('Text message failed:', error.message);
    return false;
  });
  notification.smsAttemptAt = new Date();
  if (sent) notification.smsSentAt = new Date();
  await notification.save();
}

async function deliverPendingTexts(user, prefs) {
  if (!prefs.enabled || !prefs.smsEnabled || !smsConfigured() || !user.phone) return;
  const retryBefore = new Date(Date.now() - SMS_RETRY_MS);
  const pending = await Notification.find({
    user: user._id,
    clearedAt: null,
    smsSentAt: null,
    $or: [{ smsAttemptAt: null }, { smsAttemptAt: { $lt: retryBefore } }],
  })
    .sort({ createdAt: -1 })
    .limit(5);
  for (const notification of pending) {
    await textNotification(user, notification, prefs);
  }
}

async function sendNotificationEmail(user, notification) {
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT || 587,
    secure: env.SMTP_PORT === 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
  await transport.sendMail({
    from: env.SMTP_FROM || env.SMTP_USER,
    to: user.email,
    subject: notification.title,
    text: `${notification.body}\n\nOpen BillBuddy to review this bill.`,
  });
}

async function clearReminders(filter) {
  await Notification.updateMany(
    { clearedAt: null, kind: { $in: REMINDER_KINDS }, ...filter },
    { $set: { clearedAt: new Date(), readAt: new Date() } }
  );
}

async function keepCurrentReminders(userId, bill, dueKey, todayKey) {
  const duePrefix = `bill:${bill._id}:due:${dueKey}:`;
  const customKey = bill.customReminderAt
    ? `bill:${bill._id}:custom:${new Date(bill.customReminderAt).toISOString()}`
    : null;
  const active = await Notification.find({
    user: userId,
    bill: bill._id,
    kind: { $in: REMINDER_KINDS },
    clearedAt: null,
  }).select('_id dedupeKey');

  const stale = active
    .filter((item) => {
      const currentDue = item.dedupeKey.startsWith(duePrefix);
      const currentCustom = customKey && item.dedupeKey === customKey;
      const olderOverdue = currentDue && item.dedupeKey.includes(':overdue:') && !item.dedupeKey.endsWith(todayKey);
      return olderOverdue || (!currentDue && !currentCustom);
    })
    .map((item) => item._id);

  if (stale.length) {
    await Notification.updateMany(
      { _id: { $in: stale } },
      { $set: { clearedAt: new Date(), readAt: new Date() } }
    );
  }
}

export async function syncNotificationsForUser(userId, now = new Date()) {
  const user = await User.findById(userId);
  if (!user) return;
  const prefs = normalizeNotificationPrefs(user.notificationPrefs);

  try {
  const paidBills = await Bill.find({ owner: userId, status: 'paid' }).select('_id');
  for (const bill of paidBills) {
    await clearReminders({ user: userId, bill: bill._id });
  }

  if (!prefs.enabled || !prefs.dueReminders) {
    await clearReminders({ user: userId });
    return;
  }
  if (!prefs.overdueReminders) {
    await clearReminders({ user: userId, kind: 'overdue' });
  }
  if (minutesNow(now, prefs.timezone) < reminderMinutes(prefs.reminderTime)) return;

  const pending = await Bill.find({ owner: userId, status: 'pending' });
  const todayKey = calendarKey(now, prefs.timezone);

  for (const bill of pending) {
    const dueKey = calendarKey(bill.dueDate, prefs.timezone);
    const days = daysUntil(bill.dueDate, prefs.timezone, now);
    const subscription = isSubscription(bill);

    if (prefs.dueReminders && MILESTONES.includes(days) && (!subscription || prefs.subscriptionReminders)) {
      const copy = describeDue(bill, days);
      const dedupeKey = `bill:${bill._id}:due:${dueKey}:d${days}`;
      await insertNotification(user, {
        billId: bill._id,
        dedupeKey,
        kind: subscription ? 'subscription' : days === 0 ? 'due_today' : 'upcoming',
        title: copy.title,
        body: copy.body,
      }, prefs);
    }

    if (prefs.dueReminders && prefs.overdueReminders && days < 0 && (!subscription || prefs.subscriptionReminders)) {
      const late = Math.abs(days);
      const copy = describeOverdue(bill, late);
      const dedupeKey = `bill:${bill._id}:due:${dueKey}:overdue:${todayKey}`;
      await insertNotification(user, {
        billId: bill._id,
        dedupeKey,
        kind: 'overdue',
        title: copy.title,
        body: copy.body,
      }, prefs);
    }

    if (prefs.dueReminders && bill.customReminderAt && new Date(bill.customReminderAt) <= now) {
      const dedupeKey = `bill:${bill._id}:custom:${new Date(bill.customReminderAt).toISOString()}`;
      await insertNotification(user, {
        billId: bill._id,
        dedupeKey,
        kind: subscription ? 'subscription' : 'upcoming',
        title: `Reminder · ${bill.title}`,
        body: `You asked to be reminded about ${rupees(bill.amount)} due ${dueKey}.`,
      }, prefs);
    }

    await keepCurrentReminders(userId, bill, dueKey, todayKey);
  }
  } finally {
    await deliverPendingTexts(user, prefs);
  }
}

export async function syncAllNotifications(now = new Date()) {
  const ids = await User.find().select('_id');
  for (const user of ids) {
    await syncNotificationsForUser(user._id, now);
  }
}

export async function recordPaymentNotification(userId, bill) {
  const user = await User.findById(userId);
  if (!user) return;
  const prefs = normalizeNotificationPrefs(user.notificationPrefs);
  await clearReminders({ user: userId, bill: bill._id });
  if (!prefs.enabled || !prefs.paymentReminders) return;
  const subscription = isSubscription(bill);
  await insertNotification(user, {
    billId: bill._id,
    dedupeKey: `bill:${bill._id}:paid`,
    kind: 'payment',
    title: subscription ? `${bill.title} payment confirmed` : `Payment confirmed`,
    body: `${bill.title} was marked paid · ${rupees(bill.amount)}.`,
  }, prefs);
}

export async function reopenBillNotifications(userId, billId) {
  await Notification.updateMany(
    { user: userId, bill: billId, kind: 'payment', clearedAt: null },
    { $set: { clearedAt: new Date(), readAt: new Date() } }
  );
}

export async function recordBillRemoved(userId, bill) {
  const user = await User.findById(userId);
  if (!user) return;
  await clearReminders({ user: userId, bill: bill._id });
  if (!isSubscription(bill)) return;
  const prefs = normalizeNotificationPrefs(user.notificationPrefs);
  if (!prefs.enabled || !prefs.subscriptionReminders) return;
  await insertNotification(user, {
    billId: null,
    dedupeKey: `bill:${bill._id}:removed`,
    kind: 'system',
    title: `${bill.title} was removed`,
    body: 'This subscription will no longer send renewal reminders.',
  }, prefs);
}

export function publicNotification(doc) {
  return {
    id: doc._id,
    billId: doc.bill || null,
    kind: doc.kind,
    title: doc.title,
    body: doc.body,
    read: Boolean(doc.readAt),
    cleared: Boolean(doc.clearedAt),
    createdAt: doc.createdAt,
  };
}
