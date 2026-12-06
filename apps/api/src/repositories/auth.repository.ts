import crypto from 'node:crypto';
import type { PrismaClient } from '@prisma/client';

export interface UserRecord {
  id: string;
  email: string;
  displayName: string | null;
  avatarId: string | null;
  avatarBg: string | null;
  photoUrl: string | null;
  createdAt: Date;
  deletedAt: Date | null;
}

export interface AuthOtpRecord {
  id: string;
  email: string;
  codeHash: string;
  expiresAt: Date;
  attempts: number;
  consumedAt: Date | null;
  createdAt: Date;
}

export interface SessionRecord {
  id: string;
  userId: string;
  refreshTokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface TrustedDeviceRecord {
  id: string;
  userId: string;
  deviceId: string;
  tokenHash: string;
  expiresAt: Date;
  lastUsedAt: Date;
  createdAt: Date;
}

export interface AuthRepository {
  countRecentOtps(email: string, since: Date): Promise<number>;
  createOtp(data: { email: string; codeHash: string; expiresAt: Date }): Promise<AuthOtpRecord>;
  findLatestActiveOtp(email: string): Promise<AuthOtpRecord | null>;
  incrementOtpAttempts(otpId: string): Promise<AuthOtpRecord>;
  consumeOtp(otpId: string, consumedAt: Date): Promise<void>;

  findUserById(userId: string): Promise<UserRecord | null>;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  createUser(email: string): Promise<UserRecord>;
  updateUserProfile(
    userId: string,
    data: {
      displayName: string;
      avatarId?: string | null;
      avatarBg?: string | null;
      photoUrl?: string | null;
    },
  ): Promise<UserRecord>;
  updateUserEmail(userId: string, newEmail: string): Promise<UserRecord>;

  createSession(data: {
    userId: string;
    refreshTokenHash: string;
    expiresAt: Date;
  }): Promise<SessionRecord>;
  findSessionByTokenHash(refreshTokenHash: string): Promise<SessionRecord | null>;
  revokeSession(sessionId: string, revokedAt: Date): Promise<void>;
  revokeAllUserSessions(userId: string, revokedAt: Date): Promise<void>;

  upsertTrustedDevice(data: {
    userId: string;
    deviceId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<TrustedDeviceRecord>;
  findTrustedDevice(userId: string, deviceId: string): Promise<TrustedDeviceRecord | null>;
  touchTrustedDevice(id: string, lastUsedAt: Date, expiresAt: Date): Promise<void>;
}

export class PrismaAuthRepository implements AuthRepository {
  constructor(private readonly prisma: PrismaClient) {}

  countRecentOtps(email: string, since: Date): Promise<number> {
    return this.prisma.authOtp.count({
      where: { email, createdAt: { gte: since } },
    });
  }

  createOtp(data: { email: string; codeHash: string; expiresAt: Date }): Promise<AuthOtpRecord> {
    return this.prisma.authOtp.create({ data });
  }

  findLatestActiveOtp(email: string): Promise<AuthOtpRecord | null> {
    return this.prisma.authOtp.findFirst({
      where: { email, consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  }

  incrementOtpAttempts(otpId: string): Promise<AuthOtpRecord> {
    return this.prisma.authOtp.update({
      where: { id: otpId },
      data: { attempts: { increment: 1 } },
    });
  }

  async consumeOtp(otpId: string, consumedAt: Date): Promise<void> {
    await this.prisma.authOtp.update({
      where: { id: otpId },
      data: { consumedAt },
    });
  }

  findUserById(userId: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { id: userId } });
  }

  findUserByEmail(email: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  createUser(email: string): Promise<UserRecord> {
    return this.prisma.user.create({ data: { email } });
  }

  updateUserProfile(
    userId: string,
    data: {
      displayName: string;
      avatarId?: string | null;
      avatarBg?: string | null;
      photoUrl?: string | null;
    },
  ): Promise<UserRecord> {
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        displayName: data.displayName,
        ...(data.avatarId !== undefined ? { avatarId: data.avatarId } : {}),
        ...(data.avatarBg !== undefined ? { avatarBg: data.avatarBg } : {}),
        ...(data.photoUrl !== undefined ? { photoUrl: data.photoUrl } : {}),
      },
    });
  }

  updateUserEmail(userId: string, newEmail: string): Promise<UserRecord> {
    return this.prisma.user.update({
      where: { id: userId },
      data: { email: newEmail },
    });
  }

  createSession(data: {
    userId: string;
    refreshTokenHash: string;
    expiresAt: Date;
  }): Promise<SessionRecord> {
    return this.prisma.session.create({ data });
  }

  findSessionByTokenHash(refreshTokenHash: string): Promise<SessionRecord | null> {
    return this.prisma.session.findUnique({ where: { refreshTokenHash } });
  }

  async revokeSession(sessionId: string, revokedAt: Date): Promise<void> {
    await this.prisma.session.update({
      where: { id: sessionId },
      data: { revokedAt },
    });
  }

  async revokeAllUserSessions(userId: string, revokedAt: Date): Promise<void> {
    await this.prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt },
    });
  }

  upsertTrustedDevice(data: {
    userId: string;
    deviceId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<TrustedDeviceRecord> {
    return this.prisma.trustedDevice.upsert({
      where: {
        userId_deviceId: {
          userId: data.userId,
          deviceId: data.deviceId,
        },
      },
      create: {
        userId: data.userId,
        deviceId: data.deviceId,
        tokenHash: data.tokenHash,
        expiresAt: data.expiresAt,
        lastUsedAt: new Date(),
      },
      update: {
        tokenHash: data.tokenHash,
        expiresAt: data.expiresAt,
        lastUsedAt: new Date(),
      },
    });
  }

  findTrustedDevice(userId: string, deviceId: string): Promise<TrustedDeviceRecord | null> {
    return this.prisma.trustedDevice.findUnique({
      where: {
        userId_deviceId: { userId, deviceId },
      },
    });
  }

  async touchTrustedDevice(id: string, lastUsedAt: Date, expiresAt: Date): Promise<void> {
    await this.prisma.trustedDevice.update({
      where: { id },
      data: { lastUsedAt, expiresAt },
    });
  }
}

export class InMemoryAuthRepository implements AuthRepository {
  private readonly users = new Map<string, UserRecord>();
  private readonly otps: AuthOtpRecord[] = [];
  private readonly sessions = new Map<string, SessionRecord>();
  private readonly trustedDevices = new Map<string, TrustedDeviceRecord>();

  async countRecentOtps(email: string, since: Date): Promise<number> {
    return this.otps.filter((o) => o.email === email && o.createdAt >= since).length;
  }

  async createOtp(data: {
    email: string;
    codeHash: string;
    expiresAt: Date;
  }): Promise<AuthOtpRecord> {
    const record: AuthOtpRecord = {
      id: crypto.randomUUID(),
      email: data.email,
      codeHash: data.codeHash,
      expiresAt: data.expiresAt,
      attempts: 0,
      consumedAt: null,
      createdAt: new Date(),
    };
    this.otps.push(record);
    return record;
  }

  async findLatestActiveOtp(email: string): Promise<AuthOtpRecord | null> {
    const active = this.otps
      .filter((o) => o.email === email && o.consumedAt === null)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return active[0] ?? null;
  }

  async incrementOtpAttempts(otpId: string): Promise<AuthOtpRecord> {
    const otp = this.otps.find((o) => o.id === otpId);
    if (!otp) throw new Error('OTP not found');
    otp.attempts += 1;
    return otp;
  }

  async consumeOtp(otpId: string, consumedAt: Date): Promise<void> {
    const otp = this.otps.find((o) => o.id === otpId);
    if (otp) otp.consumedAt = consumedAt;
  }

  async findUserById(userId: string): Promise<UserRecord | null> {
    return this.users.get(userId) ?? null;
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    for (const user of this.users.values()) {
      if (user.email === email) return user;
    }
    return null;
  }

  async createUser(email: string): Promise<UserRecord> {
    const user: UserRecord = {
      id: crypto.randomUUID(),
      email,
      displayName: null,
      avatarId: null,
      avatarBg: null,
      photoUrl: null,
      createdAt: new Date(),
      deletedAt: null,
    };
    this.users.set(user.id, user);
    return user;
  }

  async updateUserProfile(
    userId: string,
    data: {
      displayName: string;
      avatarId?: string | null;
      avatarBg?: string | null;
      photoUrl?: string | null;
    },
  ): Promise<UserRecord> {
    const user = this.users.get(userId);
    if (!user) throw new Error('User not found');
    user.displayName = data.displayName;
    if (data.avatarId !== undefined) user.avatarId = data.avatarId;
    if (data.avatarBg !== undefined) user.avatarBg = data.avatarBg;
    if (data.photoUrl !== undefined) user.photoUrl = data.photoUrl;
    return user;
  }

  async updateUserEmail(userId: string, newEmail: string): Promise<UserRecord> {
    const user = this.users.get(userId);
    if (!user) throw new Error('User not found');
    user.email = newEmail;
    return user;
  }

  async createSession(data: {
    userId: string;
    refreshTokenHash: string;
    expiresAt: Date;
  }): Promise<SessionRecord> {
    const session: SessionRecord = {
      id: crypto.randomUUID(),
      userId: data.userId,
      refreshTokenHash: data.refreshTokenHash,
      expiresAt: data.expiresAt,
      revokedAt: null,
      createdAt: new Date(),
    };
    this.sessions.set(session.id, session);
    return session;
  }

  async findSessionByTokenHash(refreshTokenHash: string): Promise<SessionRecord | null> {
    for (const session of this.sessions.values()) {
      if (session.refreshTokenHash === refreshTokenHash) return session;
    }
    return null;
  }

  async revokeSession(sessionId: string, revokedAt: Date): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session) session.revokedAt = revokedAt;
  }

  async revokeAllUserSessions(userId: string, revokedAt: Date): Promise<void> {
    for (const session of this.sessions.values()) {
      if (session.userId === userId && session.revokedAt === null) {
        session.revokedAt = revokedAt;
      }
    }
  }

  async upsertTrustedDevice(data: {
    userId: string;
    deviceId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<TrustedDeviceRecord> {
    const key = `${data.userId}:${data.deviceId}`;
    const existing = this.trustedDevices.get(key);
    const now = new Date();
    if (existing) {
      existing.tokenHash = data.tokenHash;
      existing.expiresAt = data.expiresAt;
      existing.lastUsedAt = now;
      return existing;
    }
    const rec: TrustedDeviceRecord = {
      id: crypto.randomUUID(),
      userId: data.userId,
      deviceId: data.deviceId,
      tokenHash: data.tokenHash,
      expiresAt: data.expiresAt,
      lastUsedAt: now,
      createdAt: now,
    };
    this.trustedDevices.set(key, rec);
    return rec;
  }

  async findTrustedDevice(userId: string, deviceId: string): Promise<TrustedDeviceRecord | null> {
    return this.trustedDevices.get(`${userId}:${deviceId}`) ?? null;
  }

  async touchTrustedDevice(id: string, lastUsedAt: Date, expiresAt: Date): Promise<void> {
    for (const rec of this.trustedDevices.values()) {
      if (rec.id === id) {
        rec.lastUsedAt = lastUsedAt;
        rec.expiresAt = expiresAt;
        return;
      }
    }
  }
}
