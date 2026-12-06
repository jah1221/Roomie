import { Router, type RequestHandler } from 'express';
import type { AuthService } from '../services/auth.service.js';

export interface AuthRouterLimiters {
  requestOtpLimiter?: RequestHandler;
  verifyOtpLimiter?: RequestHandler;
}

const noop: RequestHandler = (_req, _res, next) => next();

export function createAuthRouter(
  authService: AuthService,
  limiters: AuthRouterLimiters = {},
): Router {
  const router = Router();
  const requestOtpLimiter = limiters.requestOtpLimiter ?? noop;
  const verifyOtpLimiter = limiters.verifyOtpLimiter ?? noop;

  router.post('/request-otp', requestOtpLimiter, async (req, res, next) => {
    try {
      const result = await authService.requestOtp(req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/verify-otp', verifyOtpLimiter, async (req, res, next) => {
    try {
      const result = await authService.verifyOtp(req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/trusted-login', verifyOtpLimiter, async (req, res, next) => {
    try {
      const result = await authService.trustedLogin(req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/refresh', async (req, res, next) => {
    try {
      const refreshToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '';
      const result = await authService.refreshSession(refreshToken);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/logout', async (req, res, next) => {
    try {
      const refreshToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '';
      await authService.logout(refreshToken);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
