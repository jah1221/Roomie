import { Router, type RequestHandler } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { AuthService } from '../services/auth.service.js';

export function createMeRouter(
  authService: AuthService,
  requireAuth: RequestHandler,
): Router {
  const router = Router();

  router.get('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = await authService.getMe(req.auth!.userId);
      res.status(200).json({ user });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = await authService.updateMe(req.auth!.userId, req.body);
      res.status(200).json({ user });
    } catch (err) {
      next(err);
    }
  });

  router.post('/email/request-otp', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const result = await authService.requestEmailChangeOtp(req.auth!.userId, req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/email/confirm', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = await authService.confirmEmailChange(req.auth!.userId, req.body);
      res.status(200).json({ user });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
