import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { AppError } from '../lib/errors.js';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB decoded cap

const UploadPhotoSchema = z.object({
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  base64Data: z.string().min(16).max(8_000_000),
});

const EXT_BY_MIME: Record<'image/jpeg' | 'image/png' | 'image/webp', string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export interface SupabaseStorageConfig {
  url: string;
  serviceRoleKey: string;
  bucket: string;
}

function detectImageMimeFromMagicBytes(
  buffer: Buffer,
): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

async function uploadToSupabaseStorage(
  config: SupabaseStorageConfig,
  filename: string,
  mimeType: string,
  buffer: Buffer,
): Promise<string> {
  const baseUrl = config.url.replace(/\/+$/, '');
  const uploadUrl = `${baseUrl}/storage/v1/object/${encodeURIComponent(config.bucket)}/${encodeURIComponent(filename)}`;
  const res = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.serviceRoleKey}`,
      apikey: config.serviceRoleKey,
      'Content-Type': mimeType,
      'x-upsert': 'true',
    },
    body: new Uint8Array(buffer),
  });
  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    console.error(`[Roomie Upload] Supabase Storage failed (${res.status}): ${errBody}`);
    throw new AppError(502, 'CLOUD_STORAGE_ERROR', 'Could not save proof photo to cloud storage.');
  }
  return `${baseUrl}/storage/v1/object/public/${encodeURIComponent(config.bucket)}/${encodeURIComponent(filename)}`;
}

export function createUploadRouter(
  uploadDir: string,
  requireAuth: RequestHandler,
  options?: {
    uploadLimiter?: RequestHandler;
    supabaseStorage?: SupabaseStorageConfig | null;
  },
): Router {
  const router = Router();
  const guardUpload: RequestHandler = options?.uploadLimiter ?? ((_req, _res, next) => next());

  router.post('/proof-photo', requireAuth, guardUpload, async (req, res, next) => {
    try {
      const { mimeType, base64Data } = UploadPhotoSchema.parse(req.body);
      const buffer = Buffer.from(base64Data, 'base64');
      if (buffer.length === 0) {
        throw new AppError(400, 'EMPTY_IMAGE', 'Uploaded image data is empty.');
      }
      if (buffer.length > MAX_IMAGE_BYTES) {
        throw new AppError(
          413,
          'IMAGE_TOO_LARGE',
          'Proof photo must be 5 MB or smaller.',
        );
      }
      const detectedMime = detectImageMimeFromMagicBytes(buffer);
      if (!detectedMime) {
        throw new AppError(
          400,
          'INVALID_IMAGE_FORMAT',
          'Uploaded file does not match a valid JPEG, PNG, or WebP image.',
        );
      }

      const filename = `proof-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${EXT_BY_MIME[detectedMime]}`;

      if (options?.supabaseStorage) {
        const url = await uploadToSupabaseStorage(
          options.supabaseStorage,
          filename,
          detectedMime,
          buffer,
        );
        res.status(201).json({ url, filename });
        return;
      }

      await fs.mkdir(uploadDir, { recursive: true });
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
