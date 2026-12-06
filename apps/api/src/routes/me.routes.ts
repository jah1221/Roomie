import { Router, type RequestHandler } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { AuthService } from '../services/auth.service.js';

export interface MeRouterLimiters {
  requestOtpLimiter?: RequestHandler;
  verifyOtpLimiter?: RequestHandler;
}

export function createMeRouter(
  authService: AuthService,
  requireAuth: RequestHandler,
  limiters?: MeRouterLimiters,
): Router {
  const router = Router();
  const noop: RequestHandler = (_req, _res, next) => next();
  const guardRequestOtp = limiters?.requestOtpLimiter ?? noop;
  const guardVerifyOtp = limiters?.verifyOtpLimiter ?? noop;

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

  router.post(
    '/email/request-otp',
    requireAuth,
    guardRequestOtp,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const result = await authService.requestEmailChangeOtp(req.auth!.userId, req.body);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/email/confirm',
    requireAuth,
    guardVerifyOtp,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const user = await authService.confirmEmailChange(req.auth!.userId, req.body);
        res.status(200).json({ user });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
