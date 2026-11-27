import type { NextFunction, Request, Response } from 'express';
import { verifyAccessToken } from '../lib/crypto.js';
import { AppError } from '../lib/errors.js';

export interface AuthenticatedRequest extends Request {
  auth?: {
    userId: string;
    email: string;
  };
}

export function createRequireAuth(jwtSecret: string) {
  return function requireAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
    const header = req.header('authorization');
    if (!header || !header.startsWith('Bearer ')) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Missing Bearer authorization header.'));
    }

    const token = header.slice('Bearer '.length).trim();
    try {
      const payload = verifyAccessToken(token, jwtSecret);
      req.auth = { userId: payload.sub, email: payload.email };
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
