import path from 'node:path';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { SHARED_CLEANING_PRESETS } from '@roomie/shared';
import type { ApiEnv } from './config/env.js';
import type { EmailSender } from './lib/email.js';
import {
  createScheduleExtractor,
  type ScheduleExtractor,
} from './lib/schedule-extractor.js';
import { createRequireAuth } from './middleware/auth.js';
import { errorHandler } from './middleware/error-handler.js';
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
}

export function createApp(options: CreateAppOptions): Express {
  const app = express();
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(cors());
  app.use(express.json({ limit: '12mb' }));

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

  app.use('/auth', createAuthRouter(authService));
  app.use('/me', createMeRouter(authService, requireAuth));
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
  app.use('/households/:id/schedules', createScheduleRouter(scheduleService, requireAuth));
  app.use('/households/:id', createHouseholdPlanRouter(planService, requireAuth));
  app.use('/assignments', createAssignmentRouter(planService, requireAuth));
  app.use('/change-requests', createChangeRequestRouter(planService, requireAuth));
  app.use('/notifications', createNotificationRouter(householdService, requireAuth));
  const uploadDir = path.resolve(process.cwd(), 'uploads');
  app.use('/uploads', express.static(uploadDir));
  app.use('/uploads', createUploadRouter(uploadDir, requireAuth));

  app.use(errorHandler);
  return app;
}
