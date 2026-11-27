import { loadEnv } from './config/env.js';
import { createApp } from './app.js';
import { createEmailSender } from './lib/email.js';
import { getPrismaClient } from './lib/prisma.js';
import { createScheduleExtractor } from './lib/schedule-extractor.js';
import { startPlanReminderScheduler } from './lib/reminder-scheduler.js';
import { PrismaAuthRepository } from './repositories/auth.repository.js';
import { PrismaHouseholdRepository } from './repositories/household.repository.js';
import { PrismaPlanRepository } from './repositories/plan.repository.js';
import { PrismaScheduleRepository } from './repositories/schedule.repository.js';

const env = loadEnv();
const prisma = getPrismaClient();
const householdRepository = new PrismaHouseholdRepository(prisma);
const planRepository = new PrismaPlanRepository(prisma);
const app = createApp({
  env,
  authRepository: new PrismaAuthRepository(prisma),
  householdRepository,
  scheduleRepository: new PrismaScheduleRepository(prisma),
  planRepository,
  scheduleExtractor: createScheduleExtractor(env),
  emailSender: createEmailSender(env),
});

startPlanReminderScheduler(planRepository, householdRepository);

app.listen(env.PORT, '0.0.0.0', () => {
  console.info(`Roomie API listening on http://0.0.0.0:${env.PORT}`);
});
