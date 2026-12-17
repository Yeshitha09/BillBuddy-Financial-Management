import { z } from 'zod';
import { RECURRENCE_OPTIONS } from '../utils/recurrence.js';

export const BILL_CATEGORIES = [
  'Rent',
  'Utilities',
  'Internet',
  'Mobile',
  'Subscription',
  'Loan',
  'Insurance',
  'Other',
];

export const createBillSchema = z.object({
  title: z
    .string({ required_error: 'Title is required' })
    .trim()
    .min(1, 'Title is required')
    .max(100, 'Title cannot exceed 100 characters'),
  amount: z.coerce
    .number({ required_error: 'Amount is required', invalid_type_error: 'Amount must be a number' })
    .positive('Amount must be greater than 0'),
  category: z
    .string({ required_error: 'Category is required' })
    .trim()
    .min(1, 'Category is required')
    .max(40, 'Category cannot exceed 40 characters'),
  dueDate: z.coerce.date({
    required_error: 'Due date is required',
    invalid_type_error: 'Due date must be a valid date',
  }),
  note: z.string().trim().max(500, 'Note cannot exceed 500 characters').optional().default(''),
  status: z.enum(['pending', 'paid']).optional().default('pending'),
  recurrence: z.enum(RECURRENCE_OPTIONS).optional().default('none'),
  customReminderAt: z
    .union([z.string(), z.null()])
    .optional()
    .transform((value) => {
      if (value == null || value === '') return null;
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? null : date;
    }),
});

export const updateBillSchema = createBillSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field is required for update' }
);
