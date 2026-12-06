import { z } from 'zod';

const DEV_JWT_DEFAULT = 'roomie-dev-jwt-secret-change-in-production-32chars';
const DEV_OTP_DEFAULT = 'roomie-dev-otp-hmac-secret-change-in-production';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z
    .string()
    .default('postgresql://roomie:roomie_dev_password@localhost:5432/roomie?schema=public'),
  JWT_SECRET: z.string().min(16).default(DEV_JWT_DEFAULT),
  OTP_HMAC_SECRET: z.string().min(16).default(DEV_OTP_DEFAULT),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).default(30),
  CORS_ORIGINS: z.string().optional(),
  EMAIL_PROVIDER: z.enum(['console', 'resend', 'brevo', 'webhook', 'gmail', 'smtp']).default('console'),
  RESEND_API_KEY: z.string().optional(),
  BREVO_API_KEY: z.string().optional(),
  EMAIL_WEBHOOK_URL: z.string().optional(),
  EMAIL_WEBHOOK_SECRET: z.string().optional(),
  GMAIL_USER: z.string().optional(),
  GMAIL_APP_PASSWORD: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().default('Roomie <no-reply@roomie.local>'),
  GEMINI_API_KEY: z.string().optional(),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_STORAGE_BUCKET: z.string().default('roomie-proofs'),
});

export type ApiEnv = z.infer<typeof EnvSchema>;

export function loadEnv(source: Record<string, string | undefined> = process.env): ApiEnv {
  const sanitized: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      sanitized[key] = trimmed.length > 0 ? trimmed : undefined;
    } else {
      sanitized[key] = value;
    }
  }
  const env = EnvSchema.parse(sanitized);
  if (env.NODE_ENV === 'production') {
    if (env.JWT_SECRET === DEV_JWT_DEFAULT) {
      throw new Error('JWT_SECRET must be set to a strong production secret when NODE_ENV=production.');
    }
    if (env.OTP_HMAC_SECRET === DEV_OTP_DEFAULT) {
      throw new Error(
        'OTP_HMAC_SECRET must be set to a strong production secret when NODE_ENV=production.',
      );
    }
  }
  return env;
}
