import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

// Always read server/.env, even if the command is started from the project root.
const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
dotenv.config({ path: path.join(serverRoot, '.env') });

/**
 * Validates environment variables at startup.
 * Use MONGODB_URI=memory for a local in-memory MongoDB (easy demos).
 * Use a real mongodb:// or mongodb+srv:// URI for Atlas / local MongoDB.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z
    .string()
    .min(1, 'MONGODB_URI is required')
    .refine(
      (value) =>
        value === 'memory' ||
        value.startsWith('mongodb://') ||
        value.startsWith('mongodb+srv://'),
      'MONGODB_URI must be "memory", mongodb://..., or mongodb+srv://...'
    ),
  CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
  APP_URL: z.string().url().default('http://localhost:5173'),
  JWT_SECRET: z.string().min(16).default('billbuddy-dev-only-secret'),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  SMTP_FROM: z.string().optional().default(''),
  TWILIO_ACCOUNT_SID: z.string().optional().default(''),
  TWILIO_AUTH_TOKEN: z.string().optional().default(''),
  TWILIO_FROM: z.string().optional().default(''),
  MSG91_AUTH_KEY: z.string().optional().default(''),
  MSG91_SENDER: z.string().optional().default(''),
  MSG91_TEMPLATE_ID: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment configuration:');
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

if (parsed.data.NODE_ENV === 'production' && parsed.data.JWT_SECRET === 'billbuddy-dev-only-secret') {
  console.error('JWT_SECRET must be set to a long random string in production.');
  process.exit(1);
}

export const env = parsed.data;
