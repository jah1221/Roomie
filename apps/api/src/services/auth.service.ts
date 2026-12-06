import {
  RequestOtpSchema,
  UpdateProfileSchema,
  VerifyOtpSchema,
} from '@roomie/shared';
import type { ApiEnv } from '../config/env.js';
import {
  generateOpaqueToken,
  generateSixDigitOtp,
  hmacSha256,
  safeEqualHex,
  signAccessToken,
} from '../lib/crypto.js';
import type { EmailSender } from '../lib/email.js';
import { AppError } from '../lib/errors.js';
import type { AuthRepository, UserRecord } from '../repositories/auth.repository.js';

const OTP_TTL_MS = 3 * 60 * 1000; // 3 minutes
const OTP_RATE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const OTP_MAX_PER_WINDOW = 5;
const OTP_MAX_ATTEMPTS = 5;
const TRUSTED_DEVICE_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90 days

export interface PublicUser {
  id: string;
  email: string;
  displayName: string | null;
  avatarId: string | null;
  avatarBg: string | null;
  photoUrl: string | null;
  profileCompleted: boolean;
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    avatarId: user.avatarId,
    avatarBg: user.avatarBg,
    photoUrl: user.photoUrl,
    profileCompleted: Boolean(user.displayName && user.displayName.trim().length > 0),
  };
}

export class AuthService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly emailSender: EmailSender,
    private readonly env: ApiEnv,
  ) {}

  async requestOtp(rawInput: unknown): Promise<{ expiresInSeconds: number }> {
    const { email } = RequestOtpSchema.parse(rawInput);
    const normalizedEmail = email.toLowerCase();
    const now = new Date();
    const windowStart = new Date(now.getTime() - OTP_RATE_WINDOW_MS);

    const recentCount = await this.repo.countRecentOtps(normalizedEmail, windowStart);
    if (recentCount >= OTP_MAX_PER_WINDOW) {
      throw new AppError(
        429,
        'OTP_RATE_LIMITED',
        'Too many verification codes requested. Please wait a few minutes and try again.',
      );
    }

    const code = generateSixDigitOtp();
    const codeHash = hmacSha256(`login:${normalizedEmail}:${code}`, this.env.OTP_HMAC_SECRET);
    const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

    await this.repo.createOtp({ email: normalizedEmail, codeHash, expiresAt });
    await this.emailSender.send({
      to: normalizedEmail,
      subject: 'Your Roomie verification code',
      text: `Your Roomie sign-in code is ${code}. It expires in 3 minutes.`,
    });

    return { expiresInSeconds: Math.floor(OTP_TTL_MS / 1000) };
  }

  async verifyOtp(rawInput: unknown): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresInSeconds: number;
    user: PublicUser;
    trustedDeviceToken?: string;
  }> {
    const { email, code } = VerifyOtpSchema.parse(rawInput);
    const rawObj = (rawInput && typeof rawInput === 'object' ? rawInput : {}) as Record<string, unknown>;
    const rememberDevice = rawObj.rememberDevice === true;
    const deviceId =
      typeof rawObj.deviceId === 'string' && rawObj.deviceId.trim().length >= 8
        ? rawObj.deviceId.trim().slice(0, 128)
        : null;
    const normalizedEmail = email.toLowerCase();
    const now = new Date();

    const otp = await this.repo.findLatestActiveOtp(normalizedEmail);
    if (!otp) {
      throw new AppError(400, 'OTP_NOT_FOUND', 'No active verification code found. Request a new one.');
    }

    if (otp.expiresAt <= now) {
      throw new AppError(400, 'OTP_EXPIRED', 'Verification code has expired. Request a new one.');
    }

    if (otp.attempts >= OTP_MAX_ATTEMPTS) {
      throw new AppError(
        429,
        'OTP_MAX_ATTEMPTS',
        'Too many incorrect attempts. Please request a new verification code.',
      );
    }

    const expectedHash = hmacSha256(`login:${normalizedEmail}:${code}`, this.env.OTP_HMAC_SECRET);
    if (!safeEqualHex(otp.codeHash, expectedHash)) {
      await this.repo.incrementOtpAttempts(otp.id);
      throw new AppError(400, 'OTP_INVALID', 'Invalid verification code.');
    }

    await this.repo.consumeOtp(otp.id, now);

    let user = await this.repo.findUserByEmail(normalizedEmail);
    if (!user) {
      user = await this.repo.createUser(normalizedEmail);
    }
    if (user.deletedAt) {
      throw new AppError(403, 'ACCOUNT_DELETED', 'This account has been deactivated.');
    }

    const session = await this.issueSessionTokens(user, now);
    let trustedDeviceToken: string | undefined;
    if (rememberDevice && deviceId) {
      trustedDeviceToken = generateOpaqueToken(32);
      const tokenHash = hmacSha256(trustedDeviceToken, this.env.JWT_SECRET);
      await this.repo.upsertTrustedDevice({
        userId: user.id,
        deviceId,
        tokenHash,
        expiresAt: new Date(now.getTime() + TRUSTED_DEVICE_TTL_MS),
      });
    }

    return {
      ...session,
      ...(trustedDeviceToken ? { trustedDeviceToken } : {}),
    };
  }

  async trustedLogin(rawInput: unknown): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresInSeconds: number;
    user: PublicUser;
  }> {
    const rawObj = (rawInput && typeof rawInput === 'object' ? rawInput : {}) as Record<string, unknown>;
    const email = typeof rawObj.email === 'string' ? rawObj.email.trim().toLowerCase() : '';
    const deviceId = typeof rawObj.deviceId === 'string' ? rawObj.deviceId.trim() : '';
    const trustedDeviceToken =
      typeof rawObj.trustedDeviceToken === 'string' ? rawObj.trustedDeviceToken.trim() : '';

    if (!email || deviceId.length < 8 || trustedDeviceToken.length < 16) {
      throw new AppError(401, 'TRUSTED_DEVICE_REQUIRED', 'Verification code required on this device.');
    }

    const user = await this.repo.findUserByEmail(email);
    if (!user || user.deletedAt) {
      throw new AppError(401, 'TRUSTED_DEVICE_REQUIRED', 'Verification code required on this device.');
    }

    const device = await this.repo.findTrustedDevice(user.id, deviceId);
    const now = new Date();
    if (!device || device.expiresAt <= now) {
      throw new AppError(401, 'TRUSTED_DEVICE_REQUIRED', 'Verification code required on this device.');
    }

    const candidateHash = hmacSha256(trustedDeviceToken, this.env.JWT_SECRET);
    if (!safeEqualHex(device.tokenHash, candidateHash)) {
      throw new AppError(401, 'TRUSTED_DEVICE_REQUIRED', 'Verification code required on this device.');
    }

    await this.repo.touchTrustedDevice(device.id, now, device.expiresAt);
    return this.issueSessionTokens(user, now);
  }

  async refreshSession(refreshToken: string): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresInSeconds: number;
    user: PublicUser;
  }> {
    if (!refreshToken || refreshToken.trim().length < 16) {
      throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is missing or invalid.');
    }

    const now = new Date();
    const tokenHash = hmacSha256(refreshToken, this.env.JWT_SECRET);
    const session = await this.repo.findSessionByTokenHash(tokenHash);

    if (!session) {
      throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Session not found.');
    }

    if (session.revokedAt) {
      const elapsedMs = now.getTime() - session.revokedAt.getTime();
      // Only revoke all sessions if reuse happens after the brief 10s multi-tab/reload grace window
      if (elapsedMs > 10_000) {
        await this.repo.revokeAllUserSessions(session.userId, now);
      }
      throw new AppError(401, 'REFRESH_TOKEN_REUSED', 'Session was revoked. Please sign in again.');
    }

    if (session.expiresAt <= now) {
      throw new AppError(401, 'REFRESH_TOKEN_EXPIRED', 'Session expired. Please sign in again.');
    }

    const user = await this.repo.findUserById(session.userId);
    if (!user || user.deletedAt) {
      throw new AppError(401, 'USER_NOT_FOUND', 'User account is unavailable.');
    }

    await this.repo.revokeSession(session.id, now);
    return this.issueSessionTokens(user, now);
  }

  async logout(refreshToken: string): Promise<void> {
    if (!refreshToken) return;
    const tokenHash = hmacSha256(refreshToken, this.env.JWT_SECRET);
    const session = await this.repo.findSessionByTokenHash(tokenHash);
    if (session && !session.revokedAt) {
      await this.repo.revokeSession(session.id, new Date());
    }
  }

  async getMe(userId: string): Promise<PublicUser> {
    const user = await this.repo.findUserById(userId);
    if (!user || user.deletedAt) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
    }
    return toPublicUser(user);
  }

  async updateMe(userId: string, rawInput: unknown): Promise<PublicUser> {
    const parsed = UpdateProfileSchema.parse(rawInput);
    const existing = await this.repo.findUserById(userId);
    if (!existing || existing.deletedAt) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
    }
    const updated = await this.repo.updateUserProfile(userId, parsed);
    return toPublicUser(updated);
  }

  async requestEmailChangeOtp(
    userId: string,
    rawInput: unknown,
  ): Promise<{ expiresInSeconds: number }> {
    const { email } = RequestOtpSchema.parse(rawInput);
    const normalizedEmail = email.toLowerCase();

    const currentUser = await this.repo.findUserById(userId);
    if (!currentUser || currentUser.deletedAt) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
    }
    if (currentUser.email.toLowerCase() === normalizedEmail) {
      throw new AppError(400, 'SAME_EMAIL', 'That is already your current email address.');
    }

    const existingOwner = await this.repo.findUserByEmail(normalizedEmail);
    if (existingOwner && existingOwner.id !== userId) {
      throw new AppError(
        409,
        'EMAIL_IN_USE',
        'That email address is already registered to another Roomie account.',
      );
    }

    const now = new Date();
    const windowStart = new Date(now.getTime() - OTP_RATE_WINDOW_MS);
    const recentCount = await this.repo.countRecentOtps(normalizedEmail, windowStart);
    if (recentCount >= OTP_MAX_PER_WINDOW) {
      throw new AppError(
        429,
        'OTP_RATE_LIMITED',
        'Too many verification codes requested. Please wait a few minutes and try again.',
      );
    }

    const code = generateSixDigitOtp();
    const codeHash = hmacSha256(
      `email-change:${userId}:${normalizedEmail}:${code}`,
      this.env.OTP_HMAC_SECRET,
    );
    const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

    await this.repo.createOtp({ email: normalizedEmail, codeHash, expiresAt });
    await this.emailSender.send({
      to: normalizedEmail,
      subject: 'Verify your new Roomie email address',
      text: `Your Roomie email change verification code is ${code}. It expires in 3 minutes.`,
    });

    return { expiresInSeconds: Math.floor(OTP_TTL_MS / 1000) };
  }

  async confirmEmailChange(userId: string, rawInput: unknown): Promise<PublicUser> {
    const { email, code } = VerifyOtpSchema.parse(rawInput);
    const normalizedEmail = email.toLowerCase();
    const now = new Date();

    const currentUser = await this.repo.findUserById(userId);
    if (!currentUser || currentUser.deletedAt) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
    }

    const existingOwner = await this.repo.findUserByEmail(normalizedEmail);
    if (existingOwner && existingOwner.id !== userId) {
      throw new AppError(
        409,
        'EMAIL_IN_USE',
        'That email address is already registered to another Roomie account.',
      );
    }

    const otp = await this.repo.findLatestActiveOtp(normalizedEmail);
    if (!otp) {
      throw new AppError(400, 'OTP_NOT_FOUND', 'No active verification code found. Request a new one.');
    }
    if (otp.expiresAt <= now) {
      throw new AppError(400, 'OTP_EXPIRED', 'Verification code has expired. Request a new one.');
    }
    if (otp.attempts >= OTP_MAX_ATTEMPTS) {
      throw new AppError(
        429,
        'OTP_MAX_ATTEMPTS',
        'Too many incorrect attempts. Please request a new verification code.',
      );
    }

    const expectedHash = hmacSha256(
      `email-change:${userId}:${normalizedEmail}:${code}`,
      this.env.OTP_HMAC_SECRET,
    );
    if (!safeEqualHex(otp.codeHash, expectedHash)) {
      await this.repo.incrementOtpAttempts(otp.id);
      throw new AppError(400, 'OTP_INVALID', 'Invalid verification code.');
    }

    await this.repo.consumeOtp(otp.id, now);
    const updated = await this.repo.updateUserEmail(userId, normalizedEmail);
    return toPublicUser(updated);
  }

  private async issueSessionTokens(user: UserRecord, now: Date) {
    const accessToken = signAccessToken(
      user.id,
      user.email,
      this.env.JWT_SECRET,
      this.env.ACCESS_TOKEN_TTL_SECONDS,
      now.getTime(),
    );
    const refreshToken = generateOpaqueToken(32);
    const refreshTokenHash = hmacSha256(refreshToken, this.env.JWT_SECRET);
    const refreshExpiresAt = new Date(
      now.getTime() + this.env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    );

    await this.repo.createSession({
      userId: user.id,
      refreshTokenHash,
      expiresAt: refreshExpiresAt,
    });

    return {
      accessToken,
      refreshToken,
      expiresInSeconds: this.env.ACCESS_TOKEN_TTL_SECONDS,
      user: toPublicUser(user),
    };
  }
}
