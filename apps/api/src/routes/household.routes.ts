import { Router, type RequestHandler } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { HouseholdService } from '../services/household.service.js';

export function createHouseholdRouter(
  householdService: HouseholdService,
  requireAuth: RequestHandler,
): Router {
  const router = Router();

  router.post('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const result = await householdService.createHousehold(req.auth!.userId, req.body);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/current', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const preferredId =
        typeof req.query.householdId === 'string' ? req.query.householdId : undefined;
      const result = await householdService.getCurrentHousehold(req.auth!.userId, preferredId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/join', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const result = await householdService.joinHousehold(req.auth!.userId, req.body);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const result = await householdService.updateHousehold(
        req.auth!.userId,
        String(req.params.id),
        req.body,
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/invites', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const invite = await householdService.rotateInvite(req.auth!.userId, String(req.params.id));
      res.status(201).json({ invite });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id/requests', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const requests = await householdService.listPendingRequests(
        req.auth!.userId,
        String(req.params.id),
      );
      res.status(200).json({ requests });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:id/requests/:memberId/approve',
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const member = await householdService.approveJoinRequest(
          req.auth!.userId,
          String(req.params.id),
          String(req.params.memberId),
        );
        res.status(200).json({ member });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/:id/requests/:memberId/reject',
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const member = await householdService.rejectJoinRequest(
          req.auth!.userId,
          String(req.params.id),
          String(req.params.memberId),
        );
        res.status(200).json({ member });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post('/:id/leave', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const result = await householdService.leaveHousehold(
        req.auth!.userId,
        String(req.params.id),
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.delete(
    '/:id/members/:memberId',
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const result = await householdService.removeMember(
          req.auth!.userId,
          String(req.params.id),
          String(req.params.memberId),
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/:id/chores', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const chores = await householdService.listChores(req.auth!.userId, String(req.params.id));
      res.status(200).json({ chores });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/chores', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const chore = await householdService.createChore(
        req.auth!.userId,
        String(req.params.id),
        req.body,
      );
      res.status(201).json({ chore });
    } catch (err) {
      next(err);
    }
  });

  router.delete(
    '/:id/chores/:choreId',
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const chore = await householdService.archiveChore(
          req.auth!.userId,
          String(req.params.id),
          String(req.params.choreId),
        );
        res.status(200).json({ chore });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
