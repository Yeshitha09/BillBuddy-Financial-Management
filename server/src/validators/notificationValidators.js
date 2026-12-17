import { z } from 'zod';

export const notificationPrefsSchema = z.object({
  enabled: z.boolean().optional(),
  dueReminders: z.boolean().optional(),
  overdueReminders: z.boolean().optional(),
  paymentReminders: z.boolean().optional(),
  subscriptionReminders: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
  smsEnabled: z.boolean().optional(),
  reminderTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a time like 09:00').optional(),
  timezone: z.string().trim().min(1).max(80).optional(),
});
