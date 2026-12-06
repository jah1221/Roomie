import path from 'node:path';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { SHARED_CLEANING_PRESETS } from '@roomie/shared';
import type { ApiEnv } from './config/env.js';
import type { EmailSender } from './lib/email.js';
import { AppError } from './lib/errors.js';
import {
  createScheduleExtractor,
  type ScheduleExtractor,
} from './lib/schedule-extractor.js';
import { createRequireAuth, type AuthenticatedRequest } from './middleware/auth.js';
import { errorHandler } from './middleware/error-handler.js';
import { createRateLimiter } from './middleware/rate-limit.js';
import type { AuthRepository } from './repositories/auth.repository.js';
import {
  InMemoryHouseholdRepository,
  type HouseholdRepository,
} from './repositories/household.repository.js';
import {
  InMemoryPlanRepository,
  type PlanRepository,
} from './repositories/plan.repository.js';
import {
  InMemoryScheduleRepository,
  type ScheduleRepository,
} from './repositories/schedule.repository.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createHouseholdRouter } from './routes/household.routes.js';
import { createMeRouter } from './routes/me.routes.js';
import { createNotificationRouter } from './routes/notification.routes.js';
import {
  createAssignmentRouter,
  createChangeRequestRouter,
  createHouseholdPlanRouter,
} from './routes/plan.routes.js';
import { createScheduleRouter } from './routes/schedule.routes.js';
import { createUploadRouter } from './routes/upload.routes.js';
import { AuthService } from './services/auth.service.js';
import { HouseholdService } from './services/household.service.js';
import { PlanService } from './services/plan.service.js';
import { ScheduleService } from './services/schedule.service.js';

export interface CreateAppOptions {
  env: ApiEnv;
  authRepository: AuthRepository;
  householdRepository?: HouseholdRepository;
  scheduleRepository?: ScheduleRepository;
  planRepository?: PlanRepository;
  scheduleExtractor?: ScheduleExtractor;
  emailSender: EmailSender;
  enforceRateLimitsInTest?: boolean;
}

export function createApp(options: CreateAppOptions): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  const allowedOrigins = (options.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        // Native mobile apps, health checks, and curl have no Origin header
        if (!origin) {
          callback(null, true);
          return;
        }
        // When CORS_ORIGINS is not configured in dev/test, allow local testing seamlessly
        if (allowedOrigins.length === 0 && options.env.NODE_ENV !== 'production') {
          callback(null, true);
          return;
        }
        if (allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new AppError(403, 'CORS_ORIGIN_BLOCKED', 'Origin is not allowed by CORS policy.'));
      },
    }),
  );

  app.use(express.json({ limit: '10mb' }));

  const rateLimitsEnabled =
    options.env.NODE_ENV !== 'test' || Boolean(options.enforceRateLimitsInTest);

  const requestOtpLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 5,
    keyPrefix: 'otp-req',
    enabled: rateLimitsEnabled,
  });

  const verifyOtpLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 15,
    keyPrefix: 'otp-verify',
    enabled: rateLimitsEnabled,
  });

  const aiExtractLimiter = createRateLimiter({
    windowMs: 60 * 60 * 1000,
    maxRequests: 12,
    keyPrefix: 'ai-extract',
    keyGenerator: (req) => (req as AuthenticatedRequest).auth?.userId ?? req.ip ?? 'anon',
    enabled: rateLimitsEnabled,
  });

  const uploadLimiter = createRateLimiter({
    windowMs: 60 * 60 * 1000,
    maxRequests: 30,
    keyPrefix: 'proof-upload',
    keyGenerator: (req) => (req as AuthenticatedRequest).auth?.userId ?? req.ip ?? 'anon',
    enabled: rateLimitsEnabled,
  });

  const reminderLimiter = createRateLimiter({
    windowMs: 60 * 60 * 1000,
    maxRequests: 10,
    keyPrefix: 'chore-remind',
    keyGenerator: (req) => (req as AuthenticatedRequest).auth?.userId ?? req.ip ?? 'anon',
    enabled: rateLimitsEnabled,
  });

  const authService = new AuthService(
    options.authRepository,
    options.emailSender,
    options.env,
  );
  const householdRepository = options.householdRepository ?? new InMemoryHouseholdRepository();
  const scheduleRepository = options.scheduleRepository ?? new InMemoryScheduleRepository();
  const planRepository = options.planRepository ?? new InMemoryPlanRepository();
  const scheduleExtractor = options.scheduleExtractor ?? createScheduleExtractor(options.env);

  const householdService = new HouseholdService(householdRepository);
  const scheduleService = new ScheduleService(
    scheduleRepository,
    householdRepository,
    scheduleExtractor,
  );
  const planService = new PlanService(
    planRepository,
    householdRepository,
    scheduleRepository,
  );
  const requireAuth = createRequireAuth(options.env.JWT_SECRET);

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok', service: 'roomie-api' });
  });

  app.get('/chore-presets', (_req, res) => {
    res.status(200).json({ presets: SHARED_CLEANING_PRESETS });
  });

  app.use('/auth', createAuthRouter(authService, { requestOtpLimiter, verifyOtpLimiter }));
  app.use('/me', createMeRouter(authService, requireAuth, { requestOtpLimiter, verifyOtpLimiter }));
  app.get('/households/managed', requireAuth, async (req, res, next) => {
    try {
      const authReq = req as typeof req & { auth?: { userId: string } };
      const result = await planService.getManagedHouseholdsOverview(authReq.auth!.userId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });
  app.use('/households', createHouseholdRouter(householdService, requireAuth));
  app.use(
    '/households/:id/schedules',
    createScheduleRouter(scheduleService, requireAuth, aiExtractLimiter),
  );
  app.use('/households/:id', createHouseholdPlanRouter(planService, requireAuth, reminderLimiter));
  app.use('/assignments', createAssignmentRouter(planService, requireAuth));
  app.use('/change-requests', createChangeRequestRouter(planService, requireAuth));
  app.use('/notifications', createNotificationRouter(householdService, requireAuth));

  const uploadDir = path.resolve(process.cwd(), 'uploads');
  const supabaseStorage =
    options.env.SUPABASE_URL && options.env.SUPABASE_SERVICE_ROLE_KEY
      ? {
          url: options.env.SUPABASE_URL,
          serviceRoleKey: options.env.SUPABASE_SERVICE_ROLE_KEY,
          bucket: options.env.SUPABASE_STORAGE_BUCKET,
        }
      : null;

  app.use('/uploads', express.static(uploadDir));
  app.use('/uploads', createUploadRouter(uploadDir, requireAuth, { uploadLimiter, supabaseStorage }));

  app.use(errorHandler);
  return app;
}
