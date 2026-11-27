import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { AppError } from '../lib/errors.js';

const UploadPhotoSchema = z.object({
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  base64Data: z.string().min(16).max(10_000_000),
});

const EXT_BY_MIME: Record<'image/jpeg' | 'image/png' | 'image/webp', string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export function createUploadRouter(
  uploadDir: string,
  requireAuth: RequestHandler,
): Router {
  const router = Router();

  router.post('/proof-photo', requireAuth, async (req, res, next) => {
    try {
      const { mimeType, base64Data } = UploadPhotoSchema.parse(req.body);
      const buffer = Buffer.from(base64Data, 'base64');
      if (buffer.length === 0) {
        throw new AppError(400, 'EMPTY_IMAGE', 'Uploaded image data is empty.');
      }

      await fs.mkdir(uploadDir, { recursive: true });
      const filename = `proof-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${EXT_BY_MIME[mimeType]}`;
      await fs.writeFile(path.join(uploadDir, filename), buffer);

      const host = req.get('host') ?? 'localhost:4000';
      const protocol = req.protocol || 'http';
      const url = `${protocol}://${host}/uploads/${filename}`;
      res.status(201).json({ url, filename });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
