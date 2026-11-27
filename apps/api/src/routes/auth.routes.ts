import { Router } from 'express';
import type { AuthService } from '../services/auth.service.js';

export function createAuthRouter(authService: AuthService): Router {
  const router = Router();

  router.post('/request-otp', async (req, res, next) => {
    try {
      const result = await authService.requestOtp(req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/verify-otp', async (req, res, next) => {
    try {
      const result = await authService.verifyOtp(req.body);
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
