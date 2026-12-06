import { Platform } from 'react-native';

export interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

export class RoomieApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'RoomieApiError';
    this.status = status;
    this.code = code;
  }
}

export interface ApiUser {
  id: string;
  email: string;
  displayName: string | null;
  avatarId: string | null;
  avatarBg: string | null;
  photoUrl: string | null;
  profileCompleted: boolean;
}

export interface AuthSessionResponse {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  user: ApiUser;
  trustedDeviceToken?: string;
}

const DEFAULT_API_BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

export function getApiBaseUrl(): string {
  const configured = DEFAULT_API_BASE_URL.replace(/\/+$/, '');
  const hostname =
    Platform.OS === 'web' && typeof window !== 'undefined' ? window.location?.hostname : undefined;
  if (
    (hostname === 'localhost' || hostname === '127.0.0.1') &&
    configured.startsWith('http://') &&
    !configured.startsWith('http://localhost') &&
    !configured.startsWith('http://127.0.0.1')
  ) {
    try {
      const parsed = new URL(configured);
      const basePath = parsed.pathname.replace(/\/+$/, '');
      return `http://${hostname}:${parsed.port || '4000'}${basePath}`;
    } catch {
      return 'http://localhost:4000';
    }
  }
  return configured;
}

async function requestJson<T>(
  path: string,
  options: RequestInit & { accessToken?: string } = {},
): Promise<T> {
  const { accessToken, headers, ...rest } = options;
  const res = await fetch(`${getApiBaseUrl()}${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(headers ?? {}),
    },
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = (await res.json().catch(() => ({}))) as ApiErrorPayload & T;
  if (!res.ok) {
    throw new RoomieApiError(
      res.status,
      data.error?.code ?? 'API_ERROR',
      data.error?.message ?? `Request failed with status ${res.status}`,
    );
  }
  return data;
}

export const roomieApi = {
  requestOtp(email: string) {
    return requestJson<{ expiresInSeconds: number }>('/auth/request-otp', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },
  verifyOtp(
    email: string,
    code: string,
    options?: { rememberDevice?: boolean; deviceId?: string },
  ) {
    return requestJson<AuthSessionResponse>('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({
        email,
        code,
        ...(options?.rememberDevice !== undefined ? { rememberDevice: options.rememberDevice } : {}),
        ...(options?.deviceId ? { deviceId: options.deviceId } : {}),
      }),
    });
  },
  trustedLogin(payload: { email: string; deviceId: string; trustedDeviceToken: string }) {
    return requestJson<AuthSessionResponse>('/auth/trusted-login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  refreshSession(refreshToken: string) {
    return requestJson<AuthSessionResponse>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  },
  logout(refreshToken: string) {
    return requestJson<void>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  },
  getMe(accessToken: string) {
    return requestJson<{ user: ApiUser }>('/me', {
      method: 'GET',
      accessToken,
    });
  },
  updateMe(
    accessToken: string,
    payload: {
      displayName: string;
      avatarId?: string | null;
      avatarBg?: string | null;
      photoUrl?: string | null;
    },
  ) {
    return requestJson<{ user: ApiUser }>('/me', {
      method: 'PATCH',
      accessToken,
      body: JSON.stringify(payload),
    });
  },
  requestEmailChangeOtp(accessToken: string, email: string) {
    return requestJson<{ expiresInSeconds: number }>('/me/email/request-otp', {
      method: 'POST',
      accessToken,
      body: JSON.stringify({ email }),
    });
  },
  confirmEmailChange(accessToken: string, email: string, code: string) {
    return requestJson<{ user: ApiUser }>('/me/email/confirm', {
      method: 'POST',
      accessToken,
      body: JSON.stringify({ email, code }),
    });
  },
  getChorePresets() {
    return requestJson<{ presets: unknown[] }>('/chore-presets', { method: 'GET' });
  },
  createHousehold(
    accessToken: string,
    payload: {
      name: string;
      description?: string;
      timezone?: string;
      weekStartDay?: number;
      adminParticipatesInChores?: boolean;
      presetKeys?: string[];
    },
  ) {
    return requestJson<unknown>('/households', {
      method: 'POST',
      accessToken,
      body: JSON.stringify(payload),
    });
  },
  getCurrentHousehold(accessToken: string, householdId?: string) {
    const query = householdId ? `?householdId=${encodeURIComponent(householdId)}` : '';
    return requestJson<unknown>(`/households/current${query}`, {
      method: 'GET',
      accessToken,
    });
  },
  getManagedHouseholds(accessToken: string) {
    return requestJson<unknown>('/households/managed', {
      method: 'GET',
      accessToken,
    });
  },
  joinHousehold(accessToken: string, inviteCode: string) {
    return requestJson<unknown>('/households/join', {
      method: 'POST',
      accessToken,
      body: JSON.stringify({ inviteCode }),
    });
  },
  approveJoinRequest(accessToken: string, householdId: string, memberId: string) {
    return requestJson<unknown>(`/households/${householdId}/requests/${memberId}/approve`, {
      method: 'POST',
      accessToken,
    });
  },
  leaveHousehold(accessToken: string, householdId: string) {
    return requestJson<unknown>(`/households/${householdId}/leave`, {
      method: 'POST',
      accessToken,
    });
  },
  removeHouseholdMember(accessToken: string, householdId: string, memberId: string) {
    return requestJson<{
      departedMember: { id: string; userId: string; status: string };
      unresolvedAssignmentsCount: number;
    }>(`/households/${householdId}/members/${memberId}`, {
      method: 'DELETE',
      accessToken,
    });
  },
  sendChoreReminders(accessToken: string, householdId: string) {
    return requestJson<{
      notifiedCount: number;
      remindedUserIds: string[];
      reason: 'CHORE_REMINDER' | 'APPROVAL_REMINDER' | 'NO_PLAN' | 'NO_ACTIVE_PLAN' | 'ALL_COMPLETED';
    }>(`/households/${householdId}/reminders/send`, {
      method: 'POST',
      accessToken,
    });
  },
  listNotifications(accessToken: string) {
    return requestJson<{
      notifications: Array<{
        id: string;
        userId: string;
        householdId: string | null;
        type: string;
        title: string;
        body: string;
        deepLink: string | null;
        readAt: string | null;
        createdAt: string;
      }>;
    }>('/notifications', {
      method: 'GET',
      accessToken,
    });
  },
  markAllNotificationsRead(accessToken: string) {
    return requestJson<{ updatedCount: number }>('/notifications/read-all', {
      method: 'POST',
      accessToken,
    });
  },
  extractScheduleFromImage(
    accessToken: string,
    householdId: string,
    payload: { mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; base64Data: string },
  ) {
    return requestJson<{ importId: string; status: string; preview: unknown }>(
      `/households/${householdId}/schedules/ai-extract`,
      {
        method: 'POST',
        accessToken,
        body: JSON.stringify(payload),
      },
    );
  },
  confirmScheduleImport(
    accessToken: string,
    householdId: string,
    importId: string,
    blocks: unknown[],
  ) {
    return requestJson<unknown>(
      `/households/${householdId}/schedules/imports/${importId}/confirm`,
      {
        method: 'POST',
        accessToken,
        body: JSON.stringify({ blocks }),
      },
    );
  },
  saveMySchedule(accessToken: string, householdId: string, blocks: unknown[]) {
    return requestJson<unknown>(`/households/${householdId}/schedules/me`, {
      method: 'PUT',
      accessToken,
      body: JSON.stringify({ blocks }),
    });
  },
  addScheduleException(
    accessToken: string,
    householdId: string,
    payload: {
      startDate: string;
      endDate: string;
      reasonType: 'EXAM_WEEK' | 'SCHOOL_DAY' | 'GOING_HOME' | 'OTHER';
      privateNote?: string;
      availabilityOverride?: 'UNAVAILABLE' | 'CUSTOM';
    },
  ) {
    return requestJson<unknown>(`/households/${householdId}/schedules/exceptions`, {
      method: 'POST',
      accessToken,
      body: JSON.stringify(payload),
    });
  },
  getHouseholdAvailabilitySummary(accessToken: string, householdId: string) {
    return requestJson<unknown>(`/households/${householdId}/schedules/summary`, {
      method: 'GET',
      accessToken,
    });
  },
  generateWeeklyPlan(
    accessToken: string,
    householdId: string,
    payload: { weekStartDate: string; approvalDeadlineAt?: string },
  ) {
    return requestJson<unknown>(`/households/${householdId}/plans/generate`, {
      method: 'POST',
      accessToken,
      body: JSON.stringify(payload),
    });
  },
  approveWeeklyPlan(accessToken: string, householdId: string, planId: string) {
    return requestJson<unknown>(`/households/${householdId}/plans/${planId}/approve`, {
      method: 'POST',
      accessToken,
    });
  },
  sendPlanReminders(accessToken: string, householdId: string, planId: string) {
    return requestJson<{ remindedUserIds: string[] }>(
      `/households/${householdId}/plans/${planId}/remind`,
      {
        method: 'POST',
        accessToken,
      },
    );
  },
  getHouseholdFairness(accessToken: string, householdId: string, weekStartDate: string) {
    return requestJson<unknown>(
      `/households/${householdId}/fairness?weekStartDate=${encodeURIComponent(weekStartDate)}`,
      {
        method: 'GET',
        accessToken,
      },
    );
  },
  completeAssignment(
    accessToken: string,
    assignmentId: string,
    payload: {
      proofPhotoUrl?: string | null;
      proofPhotoUrls?: string[];
      note?: string | null;
    } = {},
  ) {
    return requestJson<unknown>(`/assignments/${assignmentId}/complete`, {
      method: 'POST',
      accessToken,
      body: JSON.stringify(payload),
    });
  },
  getReassignCandidates(accessToken: string, assignmentId: string) {
    return requestJson<{
      assignmentId: string;
      dueDate: string;
      isHeavyChore: boolean;
      allBusy: boolean;
      canDeferWhenAllBusy: boolean;
      tomorrowDate: string;
      nextWeekDate: string;
      recommendedMemberId: string | null;
      candidates: Array<{
        memberId: string;
        displayName: string;
        available: boolean;
        hasSubmittedAvailability: boolean;
      }>;
    }>(`/assignments/${assignmentId}/reassign-candidates`, {
      method: 'GET',
      accessToken,
    });
  },
  listHouseholdChangeRequests(accessToken: string, householdId: string) {
    return requestJson<{
      changeRequests: Array<{
        id: string;
        assignmentId: string;
        choreTitle: string;
        type: 'REASSIGN' | 'SWAP' | 'DEFER_NEXT_WEEK';
        requestedByMemberId: string;
        targetMemberId: string | null;
        proposedDueDate: string | null;
        reason: string;
        status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED';
      }>;
    }>(`/households/${householdId}/change-requests`, {
      method: 'GET',
      accessToken,
    });
  },
  requestAssignmentChange(
    accessToken: string,
    assignmentId: string,
    payload: {
      type: 'REASSIGN' | 'SWAP' | 'DEFER_NEXT_WEEK';
      targetMemberId?: string;
      proposedDueDate?: string;
      reason: string;
    },
  ) {
    return requestJson<unknown>(`/assignments/${assignmentId}/change-requests`, {
      method: 'POST',
      accessToken,
      body: JSON.stringify(payload),
    });
  },
  respondToChangeRequest(
    accessToken: string,
    requestId: string,
    decision: 'APPROVED' | 'REJECTED',
  ) {
    return requestJson<unknown>(`/change-requests/${requestId}/respond`, {
      method: 'POST',
      accessToken,
      body: JSON.stringify({ decision }),
    });
  },
  getLatestPlan(accessToken: string, householdId: string) {
    return requestJson<unknown>(`/households/${householdId}/plans/latest`, {
      method: 'GET',
      accessToken,
    });
  },
  updateHousehold(
    accessToken: string,
    householdId: string,
    payload: { name?: string; adminParticipatesInChores?: boolean },
  ) {
    return requestJson<unknown>(`/households/${householdId}`, {
      method: 'PATCH',
      accessToken,
      body: JSON.stringify(payload),
    });
  },
  createChore(
    accessToken: string,
    householdId: string,
    payload: {
      title: string;
      description?: string;
      effortLevel: 'LIGHT' | 'MEDIUM' | 'HEAVY';
      recurrenceType: 'DAILY' | 'WEEKLY' | 'ONCE';
      weekdays?: number[];
      assignmentMode?: 'ADAPTIVE' | 'ROTATING' | 'FIXED';
    },
  ) {
    return requestJson<unknown>(`/households/${householdId}/chores`, {
      method: 'POST',
      accessToken,
      body: JSON.stringify(payload),
    });
  },
  getMySchedule(accessToken: string, householdId: string) {
    return requestJson<unknown>(`/households/${householdId}/schedules/me`, {
      method: 'GET',
      accessToken,
    });
  },
  markNotificationRead(accessToken: string, notificationId: string) {
    return requestJson<unknown>(`/notifications/${notificationId}/read`, {
      method: 'POST',
      accessToken,
    });
  },
  uploadProofPhoto(
    accessToken: string,
    payload: { mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; base64Data: string },
  ) {
    return requestJson<{ url: string; filename: string }>('/uploads/proof-photo', {
      method: 'POST',
      accessToken,
      body: JSON.stringify(payload),
    });
  },
};
