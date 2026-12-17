import { z } from 'zod';
import { normalizeIndianPhone } from '../utils/phone.js';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password cannot exceed 72 characters')
  .regex(/[A-Za-z]/, 'Password must include a letter')
  .regex(/\d/, 'Password must include a number');

export const signupSchema = z
  .object({
    fullName: z.string().trim().min(1, 'Full name is required').max(80, 'Name cannot exceed 80 characters'),
    email: z.string().trim().email('Enter a valid email address').max(120),
    phone: z.string().trim().min(1, 'Phone number is required'),
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Password and confirmation do not match',
    path: ['confirmPassword'],
  })
  .transform((data) => {
    const phone = normalizeIndianPhone(data.phone);
    return { ...data, phone };
  })
  .refine((data) => Boolean(data.phone), {
    message: 'Enter a valid 10-digit Indian mobile number',
    path: ['phone'],
  });

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Email or phone number is required'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional().default(false),
});

export const forgotSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
});

export const resetSchema = z
  .object({
    token: z.string().min(20, 'Reset link is invalid'),
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Password and confirmation do not match',
    path: ['confirmPassword'],
  });

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(1, 'Full name is required').max(80).optional(),
    email: z.string().trim().email('Enter a valid email address').max(120).optional(),
    phone: z.string().trim().min(1).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required',
  });
