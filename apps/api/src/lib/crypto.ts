import crypto from 'node:crypto';
import { AppError } from './errors.js';

export function generateSixDigitOtp(): string {
  const num = crypto.randomInt(0, 1_000_000);
  return String(num).padStart(6, '0');
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function hmacSha256(value: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(value).digest('hex');
}

export function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export interface AccessTokenPayload {
  sub: string;
  email: string;
  iat: number;
  exp: number;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export function signAccessToken(
  userId: string,
  email: string,
  secret: string,
  ttlSeconds: number,
  nowMs = Date.now(),
): string {
  const iat = Math.floor(nowMs / 1000);
  const exp = iat + ttlSeconds;
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(JSON.stringify({ sub: userId, email, iat, exp }));
  const data = `${header}.${payload}`;
  const sig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyAccessToken(
  token: string,
  secret: string,
  nowMs = Date.now(),
): AccessTokenPayload {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new AppError(401, 'INVALID_TOKEN', 'Malformed access token.');
  }
  const [header, payload, signature] = parts;
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`${header}.${payload}`)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    throw new AppError(401, 'INVALID_TOKEN', 'Invalid access token signature.');
  }

  let parsed: AccessTokenPayload;
  try {
    parsed = JSON.parse(base64UrlDecode(payload)) as AccessTokenPayload;
  } catch {
    throw new AppError(401, 'INVALID_TOKEN', 'Corrupted access token payload.');
  }

  const nowSec = Math.floor(nowMs / 1000);
  if (typeof parsed.exp !== 'number' || parsed.exp <= nowSec || !parsed.sub) {
    throw new AppError(401, 'TOKEN_EXPIRED', 'Access token has expired.');
  }
  return parsed;
}
