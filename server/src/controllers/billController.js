import { Bill } from '../models/Bill.js';
import {
  recordBillRemoved,
  recordPaymentNotification,
  reopenBillNotifications,
  syncNotificationsForUser,
} from '../services/notifications.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { ANALYTICS_RANGES, buildAnalytics, parseCustomRange } from '../utils/analytics.js';
import {
  atNoon,
  calendarDayKey,
  computeNextDueDate,
  getReminderInfo,
  isReminderWorthy,
  newSeriesId,
  startOfToday,
} from '../utils/recurrence.js';

function startOfMonth(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function endOfMonth(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
}

function touchNotifications(userId) {
  return syncNotificationsForUser(userId).catch((error) => {
    console.error('Notification sync failed:', error.message);
  });
}

function resolveAnchorDay(dueDate, existingAnchor) {
  if (existingAnchor) return existingAnchor;
  return new Date(dueDate).getDate();
}

/** Attach displayStatus + reminder fields. Never auto-flips paid. */
function withDisplayStatus(bill) {
  const obj = typeof bill.toObject === 'function' ? bill.toObject() : { ...bill };
  const reminder = getReminderInfo(obj.dueDate, obj.status);

  if (obj.status === 'paid') {
    obj.displayStatus = 'paid';
  } else if (reminder.reminderKind === 'overdue') {
    obj.displayStatus = 'overdue';
  } else {
    obj.displayStatus = 'pending';
  }

  obj.reminderLabel = reminder.reminderLabel;
  obj.reminderKind = reminder.reminderKind;
  obj.daysUntilDue = reminder.daysUntilDue;
  obj.isUpcoming = Boolean(
    obj.status === 'pending' &&
      reminder.daysUntilDue !== null &&
      reminder.daysUntilDue >= 0 &&
      reminder.daysUntilDue <= 3
  );

  return obj;
}

/**
 * For each recurring series whose latest cycle is paid, create the next
 * pending cycle if it does not already exist (no duplicates).
 */
async function ensureNextCycles(ownerId) {
  const recurring = await Bill.find({
    owner: ownerId,
    recurrence: { $ne: 'none' },
    seriesId: { $ne: null },
  }).lean();

  if (recurring.length === 0) return [];

  const bySeries = new Map();
  for (const bill of recurring) {
    if (!bySeries.has(bill.seriesId)) bySeries.set(bill.seriesId, []);
    bySeries.get(bill.seriesId).push(bill);
  }

  const created = [];

  for (const [, cycles] of bySeries) {
    cycles.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
    const latest = cycles[cycles.length - 1];
    if (!latest || latest.status !== 'paid' || latest.recurrence === 'none') continue;

    const nextDue = computeNextDueDate(
      latest.dueDate,
      latest.recurrence,
      resolveAnchorDay(latest.dueDate, latest.anchorDay)
    );
    if (!nextDue) continue;

    const nextKey = calendarDayKey(nextDue);
    const alreadyExists = cycles.some((c) => calendarDayKey(c.dueDate) === nextKey);
    if (alreadyExists) continue;

    const pendingInSeries = cycles.some((c) => c.status === 'pending');
    if (pendingInSeries) continue;

    const nextBill = await Bill.create({
      title: latest.title,
      amount: latest.amount,
      category: latest.category,
      dueDate: nextDue,
      status: 'pending',
      note: latest.note || '',
      recurrence: latest.recurrence,
      anchorDay: resolveAnchorDay(latest.dueDate, latest.anchorDay),
      seriesId: latest.seriesId,
      owner: latest.owner,
      paymentHistory: [],
      paidAt: null,
    });
    created.push(nextBill);
  }

  return created;
}

async function createNextCycleFromPaid(bill) {
  if (!bill || bill.recurrence === 'none' || !bill.seriesId) {
    return null;
  }

  const nextDue = computeNextDueDate(
    bill.dueDate,
    bill.recurrence,
    resolveAnchorDay(bill.dueDate, bill.anchorDay)
  );
  if (!nextDue) return null;

  const nextKey = calendarDayKey(nextDue);
  const siblings = await Bill.find({ seriesId: bill.seriesId, owner: bill.owner }).lean();
  const duplicate = siblings.some((c) => calendarDayKey(c.dueDate) === nextKey);
  if (duplicate) return null;

  const pendingExists = siblings.some((c) => c.status === 'pending' && String(c._id) !== String(bill._id));
  if (pendingExists) return null;

  return Bill.create({
    title: bill.title,
    amount: bill.amount,
    category: bill.category,
    dueDate: nextDue,
    status: 'pending',
    note: bill.note || '',
    recurrence: bill.recurrence,
    anchorDay: resolveAnchorDay(bill.dueDate, bill.anchorDay),
    seriesId: bill.seriesId,
    owner: bill.owner,
    paymentHistory: [],
    paidAt: null,
  });
}

function buildReminders(enriched) {
  return enriched
    .filter((b) => b.status === 'pending' && isReminderWorthy(b.reminderKind))
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .map((b) => ({
      _id: b._id,
      title: b.title,
      amount: b.amount,
      category: b.category,
      dueDate: b.dueDate,
      reminderLabel: b.reminderLabel,
      reminderKind: b.reminderKind,
      daysUntilDue: b.daysUntilDue,
      displayStatus: b.displayStatus,
      recurrence: b.recurrence,
    }));
}

export const getBills = asyncHandler(async (req, res) => {
  await ensureNextCycles(req.user._id);

  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  const filter = { owner: req.user._id };

  if (category) {
    if (category.length > 40) {
      return res.status(400).json({ success: false, message: 'Category filter is too long.' });
    }
    filter.category = category;
  }

  if (status === 'paid') {
    filter.status = 'paid';
  } else if (status === 'pending') {
    filter.status = 'pending';
    filter.dueDate = { $gte: startOfToday() };
  } else if (status === 'overdue') {
    filter.status = 'pending';
    filter.dueDate = { $lt: startOfToday() };
  }

  const bills = await Bill.find(filter).sort({ dueDate: 1, createdAt: -1 });

  res.status(200).json({
    success: true,
    count: bills.length,
    data: bills.map(withDisplayStatus),
  });
});

export const getBillSummary = asyncHandler(async (req, res) => {
  await ensureNextCycles(req.user._id);

  const today = startOfToday();
  const inSevenDays = new Date(today);
  inSevenDays.setDate(inSevenDays.getDate() + 7);

  const monthStart = startOfMonth();
  const monthEnd = endOfMonth();

  const allBills = await Bill.find({ owner: req.user._id }).lean();
  const enriched = allBills.map(withDisplayStatus);

  const paidAmount = enriched
    .filter((b) => b.status === 'paid')
    .reduce((sum, b) => sum + b.amount, 0);

  // Paid bills are never counted as pending/overdue
  const pendingAmount = enriched
    .filter((b) => b.displayStatus === 'pending')
    .reduce((sum, b) => sum + b.amount, 0);

  const overdueAmount = enriched
    .filter((b) => b.displayStatus === 'overdue')
    .reduce((sum, b) => sum + b.amount, 0);

  const overdueCount = enriched.filter((b) => b.displayStatus === 'overdue').length;

  const upcoming = enriched
    .filter(
      (b) =>
        b.status === 'pending' &&
        new Date(b.dueDate) >= today &&
        new Date(b.dueDate) <= inSevenDays
    )
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

  const monthlyExpenses = enriched
    .filter((b) => {
      const due = new Date(b.dueDate);
      return due >= monthStart && due <= monthEnd;
    })
    .reduce((sum, b) => sum + b.amount, 0);

  const monthlyTrend = [];
  for (let i = 5; i >= 0; i -= 1) {
    const cursor = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const start = startOfMonth(cursor);
    const end = endOfMonth(cursor);
    const total = enriched
      .filter((b) => {
        const due = new Date(b.dueDate);
        return due >= start && due <= end;
      })
      .reduce((sum, b) => sum + b.amount, 0);

    monthlyTrend.push({
      month: cursor.toLocaleString('en-IN', { month: 'short', year: '2-digit' }),
      total: Math.round(total * 100) / 100,
      key: `${cursor.getFullYear()}-${cursor.getMonth() + 1}`,
    });
  }

  const categoryMap = new Map();
  for (const bill of enriched) {
    categoryMap.set(bill.category, (categoryMap.get(bill.category) || 0) + bill.amount);
  }
  const byCategory = [...categoryMap.entries()]
    .map(([category, total]) => ({
      category,
      total: Math.round(total * 100) / 100,
      count: enriched.filter((b) => b.category === category).length,
    }))
    .sort((a, b) => b.total - a.total);

  const recentTransactions = [...enriched]
    .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))
    .slice(0, 6);

  const reminders = buildReminders(enriched);

  res.status(200).json({
    success: true,
    data: {
      totalAmount: enriched.reduce((sum, b) => sum + b.amount, 0),
      count: enriched.length,
      pendingAmount: Math.round(pendingAmount * 100) / 100,
      paidAmount: Math.round(paidAmount * 100) / 100,
      overdueCount,
      dueSoonCount: upcoming.length,
      byCategory,
      monthlyExpenses: Math.round(monthlyExpenses * 100) / 100,
      overdueAmount: Math.round(overdueAmount * 100) / 100,
      upcomingAmount: Math.round(upcoming.reduce((s, b) => s + b.amount, 0) * 100) / 100,
      upcomingCount: upcoming.length,
      monthlyTrend,
      recentTransactions,
      upcomingPayments: upcoming.slice(0, 6),
      reminders,
      reminderCount: reminders.length,
    },
  });
});

export const getReminders = asyncHandler(async (req, res) => {
  await ensureNextCycles(req.user._id);
  const bills = await Bill.find({ owner: req.user._id, status: 'pending' }).sort({ dueDate: 1 }).lean();
  const reminders = buildReminders(bills.map(withDisplayStatus));

  res.status(200).json({
    success: true,
    count: reminders.length,
    data: reminders,
  });
});

function assertOwned(bill, userId) {
  if (!bill || String(bill.owner) !== String(userId)) {
    const error = new Error('Bill not found');
    error.statusCode = 404;
    throw error;
  }
}

export const getAnalytics = asyncHandler(async (req, res) => {
  await ensureNextCycles(req.user._id);

  const requested = String(req.query.range || '6m').toLowerCase();
  const range = ANALYTICS_RANGES.includes(requested) ? requested : '6m';
  let bounds = null;
  if (range === 'custom') {
    const parsed = parseCustomRange(req.query.from, req.query.to);
    if (!parsed.ok) {
      return res.status(400).json({ success: false, message: parsed.message });
    }
    bounds = parsed.bounds;
  }
  const allBills = await Bill.find({ owner: req.user._id }).lean();
  const enriched = allBills.map(withDisplayStatus);
  const data = buildAnalytics(enriched, range, bounds);

  res.status(200).json({
    success: true,
    data,
  });
});

export const getBillById = asyncHandler(async (req, res) => {
  const bill = await Bill.findById(req.params.id);
  assertOwned(bill, req.user._id);
  res.status(200).json({ success: true, data: withDisplayStatus(bill) });
});

export const createBill = asyncHandler(async (req, res) => {
  const payload = { ...req.body };
  const dueDate = atNoon(payload.dueDate);
  payload.dueDate = dueDate;
  payload.recurrence = payload.recurrence || 'none';
  payload.owner = req.user._id;
  payload.anchorDay = resolveAnchorDay(dueDate, null);

  if (payload.recurrence !== 'none') {
    payload.seriesId = newSeriesId();
  } else {
    payload.seriesId = null;
  }

  if (payload.status === 'paid') {
    const paidAt = new Date();
    payload.paidAt = paidAt;
    payload.paymentHistory = [
      {
        amount: payload.amount,
        paidAt,
        dueDate,
        note: 'Marked paid on create',
      },
    ];
  } else {
    payload.paymentHistory = [];
    payload.paidAt = null;
  }

  const bill = await Bill.create(payload);

  // If created already paid + recurring, spawn the next cycle
  if (bill.status === 'paid' && bill.recurrence !== 'none') {
    await createNextCycleFromPaid(bill);
  }

  await touchNotifications(req.user._id);
  if (bill.status === 'paid') await recordPaymentNotification(req.user._id, bill);

  res.status(201).json({
    success: true,
    message: 'Bill created',
    data: withDisplayStatus(bill),
  });
});

export const updateBill = asyncHandler(async (req, res) => {
  const existing = await Bill.findById(req.params.id);
  assertOwned(existing, req.user._id);

  const updates = { ...req.body };
  delete updates.owner;

  if (updates.dueDate) {
    updates.dueDate = atNoon(updates.dueDate);
    updates.anchorDay = resolveAnchorDay(updates.dueDate, existing.anchorDay);
  }

  if (updates.recurrence !== undefined) {
    if (updates.recurrence === 'none') {
      updates.seriesId = null;
    } else if (!existing.seriesId || existing.recurrence === 'none') {
      updates.seriesId = existing.seriesId || newSeriesId();
      if (!updates.anchorDay) {
        updates.anchorDay = resolveAnchorDay(updates.dueDate || existing.dueDate, existing.anchorDay);
      }
    }
  }

  if (updates.status === 'paid' && existing.status !== 'paid') {
    const paidAt = updates.paidAt ? new Date(updates.paidAt) : new Date();
    updates.paidAt = paidAt;
    const history = [...(existing.paymentHistory || [])];
    history.push({
      amount: updates.amount ?? existing.amount,
      paidAt,
      dueDate: updates.dueDate || existing.dueDate,
      note: 'Marked paid via update',
    });
    updates.paymentHistory = history;
  }

  if (updates.status === 'pending' && existing.status === 'paid') {
    updates.paidAt = null;
    updates.paymentHistory = (existing.paymentHistory || []).slice(0, -1);
  } else if (updates.status === 'pending') {
    updates.paidAt = null;
  }

  const bill = await Bill.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });

  if (bill.status === 'paid' && bill.recurrence !== 'none' && existing.status !== 'paid') {
    await createNextCycleFromPaid(bill);
  }

  await touchNotifications(req.user._id);
  if (bill.status === 'paid' && existing.status !== 'paid') {
    await recordPaymentNotification(req.user._id, bill);
  }

  res.status(200).json({
    success: true,
    message: 'Bill updated',
    data: withDisplayStatus(bill),
  });
});

export const markBillPaid = asyncHandler(async (req, res) => {
  const bill = await Bill.findById(req.params.id);
  assertOwned(bill, req.user._id);

  if (bill.status === 'paid') {
    res.status(200).json({
      success: true,
      message: 'Bill already marked as paid',
      data: withDisplayStatus(bill),
    });
    return;
  }

  const paidAt = new Date();
  bill.status = 'paid';
  bill.paidAt = paidAt;
  bill.paymentHistory = [
    ...(bill.paymentHistory || []),
    {
      amount: bill.amount,
      paidAt,
      dueDate: bill.dueDate,
      note: 'Marked paid',
    },
  ];
  await bill.save();

  const nextCycle = await createNextCycleFromPaid(bill);
  await recordPaymentNotification(req.user._id, bill);
  await touchNotifications(req.user._id);

  res.status(200).json({
    success: true,
    message: nextCycle
      ? 'Bill marked as paid; next billing cycle created'
      : 'Bill marked as paid',
    data: withDisplayStatus(bill),
    nextCycle: nextCycle ? withDisplayStatus(nextCycle) : null,
  });
});

export const markBillUnpaid = asyncHandler(async (req, res) => {
  const bill = await Bill.findById(req.params.id);
  assertOwned(bill, req.user._id);

  if (bill.status !== 'paid') {
    res.status(200).json({
      success: true,
      message: 'Bill is already unpaid',
      data: withDisplayStatus(bill),
    });
    return;
  }

  bill.status = 'pending';
  bill.paidAt = null;
  if (bill.paymentHistory?.length) {
    bill.paymentHistory = bill.paymentHistory.slice(0, -1);
  }
  await bill.save();
  await reopenBillNotifications(req.user._id, bill._id);
  await touchNotifications(req.user._id);

  res.status(200).json({
    success: true,
    message: 'Bill marked as unpaid',
    data: withDisplayStatus(bill),
  });
});

export const deleteBill = asyncHandler(async (req, res) => {
  const bill = await Bill.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
  if (!bill) {
    const error = new Error('Bill not found');
    error.statusCode = 404;
    throw error;
  }
  await recordBillRemoved(req.user._id, bill);
  res.status(200).json({
    success: true,
    message: 'Bill deleted',
    data: withDisplayStatus(bill),
  });
});
