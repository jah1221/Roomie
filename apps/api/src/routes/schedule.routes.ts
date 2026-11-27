import { Router, type RequestHandler } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { ScheduleService } from '../services/schedule.service.js';

export function createScheduleRouter(
  scheduleService: ScheduleService,
  requireAuth: RequestHandler,
): Router {
  const router = Router({ mergeParams: true });

  router.get('/me', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const result = await scheduleService.getMySchedule(
        req.auth!.userId,
        String(req.params.id),
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.put('/me', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const result = await scheduleService.saveMySchedule(
        req.auth!.userId,
        String(req.params.id),
        req.body,
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/ai-extract', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const result = await scheduleService.extractFromImage(
        req.auth!.userId,
        String(req.params.id),
        req.body,
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/imports/:importId/confirm',
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const result = await scheduleService.confirmImport(
          req.auth!.userId,
          String(req.params.id),
          String(req.params.importId),
          req.body,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post('/exceptions', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const result = await scheduleService.addException(
        req.auth!.userId,
        String(req.params.id),
        req.body,
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.delete(
    '/exceptions/:exceptionId',
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        await scheduleService.deleteException(
          req.auth!.userId,
          String(req.params.id),
          String(req.params.exceptionId),
        );
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/summary', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const result = await scheduleService.getHouseholdAvailabilitySummary(
        req.auth!.userId,
        String(req.params.id),
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
