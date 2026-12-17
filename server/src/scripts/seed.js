import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { Bill } from '../models/Bill.js';
import { newSeriesId } from '../utils/recurrence.js';

function daysFromNow(days) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return date;
}

function monthsAgo(months, day = 10) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setMonth(date.getMonth() - months);
  date.setDate(Math.min(day, new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()));
  return date;
}

const rentSeries = newSeriesId();
const wifiSeries = newSeriesId();
const netflixSeries = newSeriesId();
const elecSeries = newSeriesId();

const samples = [
  {
    title: 'Home WiFi (Airtel)',
    amount: 999,
    category: 'Internet',
    dueDate: daysFromNow(2),
    status: 'pending',
    note: 'Check UPI auto-pay',
    recurrence: 'monthly',
    anchorDay: daysFromNow(2).getDate(),
    seriesId: wifiSeries,
  },
  {
    title: 'Electricity bill',
    amount: 1850,
    category: 'Utilities',
    dueDate: daysFromNow(-3),
    status: 'pending',
    note: 'Late fee risk — still unpaid',
    recurrence: 'monthly',
    anchorDay: daysFromNow(-3).getDate(),
    seriesId: elecSeries,
  },
  {
    title: 'PG / Rent',
    amount: 12000,
    category: 'Rent',
    dueDate: daysFromNow(5),
    status: 'pending',
    note: 'Pay landlord by 5th',
    recurrence: 'monthly',
    anchorDay: daysFromNow(5).getDate(),
    seriesId: rentSeries,
  },
  {
    title: 'Netflix',
    amount: 649,
    category: 'Subscription',
    dueDate: daysFromNow(-5),
    status: 'paid',
    note: 'Paid this cycle — next should auto-create',
    paidAt: daysFromNow(-5),
    recurrence: 'monthly',
    anchorDay: daysFromNow(-5).getDate(),
    seriesId: netflixSeries,
    paymentHistory: [
      {
        amount: 649,
        paidAt: daysFromNow(-5),
        dueDate: daysFromNow(-5),
        note: 'Marked paid',
      },
    ],
  },
  {
    title: 'Mobile recharge',
    amount: 299,
    category: 'Mobile',
    dueDate: monthsAgo(1, 8),
    status: 'paid',
    paidAt: monthsAgo(1, 7),
    recurrence: 'none',
    paymentHistory: [
      {
        amount: 299,
        paidAt: monthsAgo(1, 7),
        dueDate: monthsAgo(1, 8),
        note: 'Marked paid',
      },
    ],
  },
  {
    title: 'Last month electricity',
    amount: 1720,
    category: 'Utilities',
    dueDate: monthsAgo(1, 12),
    status: 'paid',
    paidAt: monthsAgo(1, 11),
    recurrence: 'none',
    paymentHistory: [
      {
        amount: 1720,
        paidAt: monthsAgo(1, 11),
        dueDate: monthsAgo(1, 12),
        note: 'Marked paid',
      },
    ],
  },
  {
    title: 'Spotify',
    amount: 119,
    category: 'Subscription',
    dueDate: monthsAgo(2, 4),
    status: 'paid',
    paidAt: monthsAgo(2, 3),
    recurrence: 'none',
    paymentHistory: [
      {
        amount: 119,
        paidAt: monthsAgo(2, 3),
        dueDate: monthsAgo(2, 4),
        note: 'Marked paid',
      },
    ],
  },
  {
    title: 'Health insurance',
    amount: 3500,
    category: 'Insurance',
    dueDate: monthsAgo(2, 20),
    status: 'paid',
    paidAt: monthsAgo(2, 18),
    recurrence: 'none',
    paymentHistory: [
      {
        amount: 3500,
        paidAt: monthsAgo(2, 18),
        dueDate: monthsAgo(2, 20),
        note: 'Marked paid',
      },
    ],
  },
  {
    title: 'Education loan EMI',
    amount: 4500,
    category: 'Loan',
    dueDate: monthsAgo(3, 5),
    status: 'paid',
    paidAt: monthsAgo(3, 5),
    recurrence: 'none',
    paymentHistory: [
      {
        amount: 4500,
        paidAt: monthsAgo(3, 5),
        dueDate: monthsAgo(3, 5),
        note: 'Marked paid',
      },
    ],
  },
  {
    title: 'Older rent',
    amount: 12000,
    category: 'Rent',
    dueDate: monthsAgo(4, 5),
    status: 'paid',
    paidAt: monthsAgo(4, 4),
    recurrence: 'monthly',
    anchorDay: 5,
    seriesId: rentSeries,
    paymentHistory: [
      {
        amount: 12000,
        paidAt: monthsAgo(4, 4),
        dueDate: monthsAgo(4, 5),
        note: 'Marked paid',
      },
    ],
  },
  {
    title: 'Gym membership',
    amount: 999,
    category: 'Subscription',
    dueDate: daysFromNow(0),
    status: 'pending',
    note: 'Due today',
    recurrence: 'monthly',
    anchorDay: new Date().getDate(),
    seriesId: newSeriesId(),
  },
  {
    title: 'Water bill',
    amount: 420,
    category: 'Utilities',
    dueDate: daysFromNow(1),
    status: 'pending',
    note: 'Due tomorrow',
    recurrence: 'quarterly',
    anchorDay: daysFromNow(1).getDate(),
    seriesId: newSeriesId(),
  },
  {
    title: 'Car insurance premium',
    amount: 8900,
    category: 'Insurance',
    dueDate: daysFromNow(3),
    status: 'pending',
    note: 'One-time payment',
    recurrence: 'none',
  },
];

async function seed() {
  await connectDatabase();
  await Bill.deleteMany({});
  await Bill.insertMany(samples);
  console.log(`🌱 Seeded ${samples.length} bills (with recurring + reminders)`);
  await disconnectDatabase();
}

seed().catch(async (error) => {
  console.error(error);
  await disconnectDatabase().catch(() => {});
  process.exit(1);
});
