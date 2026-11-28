import { Router, type RequestHandler } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { HouseholdService } from '../services/household.service.js';

export function createNotificationRouter(
  householdService: HouseholdService,
  requireAuth: RequestHandler,
): Router {
  const router = Router();

  router.get('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const notifications = await householdService.listNotifications(req.auth!.userId);
      res.status(200).json({ notifications });
    } catch (err) {
      next(err);
    }
  });

  router.post('/read-all', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const result = await householdService.markAllNotificationsRead(req.auth!.userId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/read', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const notification = await householdService.markNotificationRead(
        req.auth!.userId,
        String(req.params.id),
      );
      res.status(200).json({ notification });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
