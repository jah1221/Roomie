import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z
    .string()
    .default('postgresql://roomie:roomie_dev_password@localhost:5432/roomie?schema=public'),
  JWT_SECRET: z
    .string()
    .min(16)
    .default('roomie-dev-jwt-secret-change-in-production-32chars'),
  OTP_HMAC_SECRET: z
    .string()
    .min(16)
    .default('roomie-dev-otp-hmac-secret-change-in-production'),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).default(30),
  EMAIL_PROVIDER: z.enum(['console', 'resend', 'gmail', 'smtp']).default('console'),
  RESEND_API_KEY: z.string().optional(),
  GMAIL_USER: z.string().optional(),
  GMAIL_APP_PASSWORD: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().default('Roomie <no-reply@roomie.local>'),
  GEMINI_API_KEY: z.string().optional(),
});

export type ApiEnv = z.infer<typeof EnvSchema>;

export function loadEnv(source: Record<string, string | undefined> = process.env): ApiEnv {
  return EnvSchema.parse(source);
}
