import { Router, type RequestHandler } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { PlanService } from '../services/plan.service.js';

export function createHouseholdPlanRouter(
  planService: PlanService,
  requireAuth: RequestHandler,
  reminderLimiter?: RequestHandler,
): Router {
  const router = Router({ mergeParams: true });

  router.post('/plans/generate', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const result = await planService.generatePlan(
        req.auth!.userId,
        String(req.params.id),
        req.body,
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/plans/latest', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const result = await planService.getLatestPlan(
        req.auth!.userId,
        String(req.params.id),
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/plans/:planId', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const result = await planService.getPlan(
        req.auth!.userId,
        String(req.params.id),
        String(req.params.planId),
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/plans/:planId/approve',
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const result = await planService.approvePlan(
          req.auth!.userId,
          String(req.params.id),
          String(req.params.planId),
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/plans/:planId/remind',
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const result = await planService.sendApprovalReminders(
          req.auth!.userId,
          String(req.params.id),
          String(req.params.planId),
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/fairness', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const weekStartDate =
        typeof req.query.weekStartDate === 'string'
          ? req.query.weekStartDate
          : new Date().toISOString().slice(0, 10);
      const result = await planService.getHouseholdFairness(
        req.auth!.userId,
        String(req.params.id),
        weekStartDate,
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/change-requests', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const result = await planService.listHouseholdChangeRequests(
        req.auth!.userId,
        String(req.params.id),
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  const reminderHandlers: RequestHandler[] = [requireAuth];
  if (reminderLimiter) reminderHandlers.push(reminderLimiter);
  router.post(
    '/reminders/send',
    ...reminderHandlers,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const result = await planService.sendChoreReminders(
          req.auth!.userId,
          String(req.params.id),
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export function createAssignmentRouter(
  planService: PlanService,
  requireAuth: RequestHandler,
): Router {
  const router = Router();

  router.post('/:id/complete', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const result = await planService.completeAssignment(
        req.auth!.userId,
        String(req.params.id),
        req.body,
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get(
    '/:id/reassign-candidates',
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const result = await planService.getReassignCandidates(
          req.auth!.userId,
          String(req.params.id),
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post('/:id/change-requests', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const result = await planService.createChangeRequest(
        req.auth!.userId,
        String(req.params.id),
        req.body,
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export function createChangeRequestRouter(
  planService: PlanService,
  requireAuth: RequestHandler,
): Router {
  const router = Router();

  router.post('/:id/respond', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const result = await planService.respondToChangeRequest(
        req.auth!.userId,
        String(req.params.id),
        req.body,
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
