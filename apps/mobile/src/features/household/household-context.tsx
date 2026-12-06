import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { useAuth } from '@/features/auth/auth-context';
import { roomieApi, RoomieApiError } from '@/services/api-client';

export type MobileRole = 'ADMIN' | 'RENTER';
export type MobileEffort = 'LIGHT' | 'MEDIUM' | 'HEAVY';
export type MobileRecurrence = 'DAILY' | 'WEEKLY';
export type MobileExceptionReason = 'EXAM_WEEK' | 'SCHOOL_DAY' | 'GOING_HOME' | 'OTHER';

export interface MobileChorePreset {
  key: string;
  title: string;
  description: string;
  effort: MobileEffort;
  points: 1 | 2 | 3;
  recurrence: MobileRecurrence;
}

export const MOBILE_CLEANING_PRESETS: readonly MobileChorePreset[] = [
  {
    key: 'take-out-trash',
    title: 'Take Out Trash & Recycling',
    description: 'Empty shared kitchen and common-area bins.',
    effort: 'LIGHT',
    points: 1,
    recurrence: 'DAILY',
  },
  {
    key: 'kitchen-sink-counters',
    title: 'Wash Kitchen Sink & Counters',
    description: 'Clear shared sink area and wipe counters.',
    effort: 'LIGHT',
    points: 1,
    recurrence: 'DAILY',
  },
  {
    key: 'tidy-living-dining',
    title: 'Tidy Common Living & Dining',
    description: 'Straighten shared area and wipe dining table.',
    effort: 'LIGHT',
    points: 1,
    recurrence: 'DAILY',
  },
  {
    key: 'sweep-mop-common',
    title: 'Sweep & Mop Common Floor',
    description: 'Sweep and mop shared hallway and living floors.',
    effort: 'MEDIUM',
    points: 2,
    recurrence: 'WEEKLY',
  },
  {
    key: 'clean-shared-bathroom',
    title: 'Clean Shared Bathroom',
    description: 'Scrub toilet, sink, mirror, and shower floor.',
    effort: 'HEAVY',
    points: 3,
    recurrence: 'WEEKLY',
  },
  {
    key: 'deep-clean-kitchen',
    title: 'Deep Clean Kitchen & Fridge',
    description: 'Clean stovetop, microwave, and shared fridge shelves.',
    effort: 'HEAVY',
    points: 3,
    recurrence: 'WEEKLY',
  },
] as const;

export interface MobileMember {
  id: string;
  name: string;
  role: MobileRole;
  participatesInChores: boolean;
  hasSubmittedAvailability: boolean;
  status: 'ACTIVE' | 'PENDING';
  fourWeekCompletedPoints: number;
}

export interface MobileChore {
  id: string;
  title: string;
  description: string;
  effort: MobileEffort;
  points: 1 | 2 | 3;
  recurrence: MobileRecurrence;
}

export interface MobileScheduleBlock {
  id: string;
  dayOfWeek: number;
  dayLabel: string;
  startMinute: number;
  endMinute: number;
  startTime: string;
  endTime: string;
  privateLabel: string;
  source: 'MANUAL' | 'AI_IMPORT';
}

export interface MobileBusyException {
  id: string;
  startDate: string;
  endDate: string;
  reason: MobileExceptionReason;
  privateNote: string;
}

export interface MobileAssignment {
  id: string;
  choreTitle: string;
  dueDate: string;
  dueLabel: string;
  points: 1 | 2 | 3;
  recurrence: MobileRecurrence;
  assignedMemberId: string | null;
  status: 'PROPOSED' | 'ASSIGNED' | 'COMPLETED' | 'UNRESOLVED';
  conflictReason?: string | null;
  proofPhotoUri?: string | null;
  proofPhotoUris?: string[];
}

export interface ReassignCandidate {
  memberId: string;
  displayName: string;
  available: boolean;
  hasSubmittedAvailability: boolean;
}

export interface ReassignCandidatesResult {
  assignmentId: string;
  dueDate: string;
  isHeavyChore: boolean;
  allBusy: boolean;
  canDeferWhenAllBusy: boolean;
  tomorrowDate: string;
  nextWeekDate: string;
  recommendedMemberId: string | null;
  candidates: ReassignCandidate[];
}

export interface MobileReassignmentRequest {
  id: string;
  assignmentId: string;
  choreTitle: string;
  type: 'REASSIGN' | 'SWAP' | 'DEFER_NEXT_WEEK';
  fromMemberId: string;
  toMemberId: string;
  proposedDueDate?: string | null;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
}

export interface MobileNotification {
  id: string;
  title: string;
  body: string;
  read: boolean;
}

export interface ManagedUnitSummary {
  id: string;
  name: string;
  inviteCode: string;
  adminParticipatesInChores: boolean;
  activeMembersCount: number;
  pendingRequestsCount: number;
  choresCount: number;
  planStatus: string;
  totalAssignments: number;
  completedAssignments: number;
  monthlyCheckDue?: boolean;
}

export interface CompletionEvidenceItem {
  id: string;
  householdId: string;
  householdName: string;
  assignmentId: string;
  choreTitle: string;
  completedByMemberId: string;
  completedByName?: string;
  completedAt: string;
  pointsAwarded: number;
  proofPhotoUrl: string | null;
  proofPhotoUrls?: string[];
  note: string | null;
}

export interface PreviousWeekMissedItem {
  id: string;
  choreId: string;
  choreTitle: string;
  assignedMemberId: string | null;
  dueDate: string;
  dueLabel: string;
  effortPoints: number;
}

export interface MobileHouseholdState {
  id: string;
  name: string;
  inviteCode: string;
  myMemberId: string;
  myRole: MobileRole;
  membershipStatus: 'ACTIVE' | 'PENDING';
  adminParticipatesInChores: boolean;
  planId: string | null;
  planStatus: 'NONE' | 'PENDING_APPROVAL' | 'ACTIVE';
  approvedMemberIds: string[];
  members: MobileMember[];
  chores: MobileChore[];
  scheduleBlocks: MobileScheduleBlock[];
  aiImportId: string | null;
  aiPreviewBlocks: MobileScheduleBlock[] | null;
  exceptions: MobileBusyException[];
  assignments: MobileAssignment[];
  previousWeekMissed: PreviousWeekMissedItem[];
  reassignmentRequests: MobileReassignmentRequest[];
  notifications: MobileNotification[];
}

export interface UploadablePhoto {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  base64Data: string;
}

interface WorkspaceContextValue {
  household: MobileHouseholdState | null;
  managedUnits: ManagedUnitSummary[];
  evidences: CompletionEvidenceItem[];
  isHomeowner: boolean;
  loading: boolean;
  hydrated: boolean;
  selectHousehold: (householdId: string) => Promise<void>;
  refreshWorkspace: (preferredHouseholdId?: string) => Promise<void>;
  createHousehold: (input: {
    name: string;
    adminParticipatesInChores: boolean;
    presetKeys: string[];
  }) => Promise<void>;
  joinHousehold: (inviteCode: string) => Promise<void>;
  toggleAdminParticipation: () => Promise<void>;
  approvePendingMember: (memberId: string) => Promise<void>;
  addChore: (chore: Omit<MobileChore, 'id'>) => Promise<void>;
  startAiSchedulePreview: (image?: UploadablePhoto) => Promise<void>;
  updateAiPreviewBlock: (id: string, patch: Partial<MobileScheduleBlock>) => void;
  removeAiPreviewBlock: (id: string) => void;
  confirmAiPreview: () => Promise<void>;
  discardAiPreview: () => void;
  addManualScheduleBlock: (block: {
    dayLabel: string;
    startTime: string;
    endTime: string;
    privateLabel: string;
  }) => Promise<void>;
  addBusyException: (exception: Omit<MobileBusyException, 'id'>) => Promise<void>;
  generateWeeklyPlan: () => Promise<void>;
  approveWeeklyPlan: () => Promise<void>;
  sendPlanReminder: () => Promise<void>;
  sendChoreReminders: () => Promise<{ notifiedCount: number; reason: string }>;
  removeMember: (memberId: string) => Promise<{ unresolvedAssignmentsCount: number }>;
  markAssignmentDone: (
    assignmentId: string,
    proofPhotos?: UploadablePhoto | UploadablePhoto[] | null,
  ) => Promise<void>;
  getReassignCandidates: (assignmentId: string) => Promise<ReassignCandidatesResult>;
  deferAssignmentToDate: (
    assignmentId: string,
    proposedDueDate: string,
    reason: string,
  ) => Promise<void>;
  deferAssignmentToNextWeek: (assignmentId: string) => Promise<void>;
  requestReassignment: (assignmentId: string, toMemberId: string, reason: string) => Promise<void>;
  respondReassignment: (requestId: string, decision: 'APPROVED' | 'REJECTED') => Promise<void>;
  leaveHousehold: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function minuteToTime(min: number): string {
  const clamped = Math.max(0, Math.min(1439, Math.round(min)));
  const h24 = Math.floor(clamped / 60);
  const m = clamped % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

function timeToMinute(time: string, fallback: number): number {
  const cleaned = time.trim().toUpperCase();
  // Support 12-hour AM/PM format (e.g., "9:00 AM", "1:30 PM", "12:00 PM")
  const ampmMatch = cleaned.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (ampmMatch) {
    let h = Number(ampmMatch[1]);
    const m = Math.min(59, Math.max(0, Number(ampmMatch[2])));
    const period = ampmMatch[3];
    if (h < 1 || h > 12) return fallback;
    if (period === 'AM') {
      h = h === 12 ? 0 : h;
    } else {
      h = h === 12 ? 12 : h + 12;
    }
    return h * 60 + m;
  }
  // Graceful fallback for 24-hour input (e.g., "14:00")
  const h24Match = cleaned.match(/^(\d{1,2}):(\d{2})$/);
  if (!h24Match) return fallback;
  const h = Math.min(23, Math.max(0, Number(h24Match[1])));
  const m = Math.min(59, Math.max(0, Number(h24Match[2])));
  return h * 60 + m;
}

function dayLabelToNumber(label: string): number {
  const lower = label.toLowerCase();
  if (lower.includes('sun')) return 0;
  if (lower.includes('mon')) return 1;
  if (lower.includes('tue')) return 2;
  if (lower.includes('wed')) return 3;
  if (lower.includes('thu')) return 4;
  if (lower.includes('fri')) return 5;
  if (lower.includes('sat')) return 6;
  return 1;
}

function getCurrentMondayIso(): string {
  const now = new Date();
  const day = now.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
  const y = monday.getFullYear();
  const m = String(monday.getMonth() + 1).padStart(2, '0');
  const d = String(monday.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function pointsToEffort(pts: number): MobileEffort {
  if (pts >= 3) return 'HEAVY';
  if (pts === 2) return 'MEDIUM';
  return 'LIGHT';
}

const FULL_DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const SHORT_MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

function formatDueDateWithDay(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return isoDate;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
  if (Number.isNaN(d.getTime())) return isoDate;
  return `${FULL_DAY_NAMES[d.getDay()]}, ${SHORT_MONTH_NAMES[d.getMonth()]} ${d.getDate()}`;
}

function getTodayLocalIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const WORKSPACE_CACHE_PREFIX = 'roomie_workspace_cache_v1:';

interface WorkspaceCacheSnapshot {
  household: MobileHouseholdState | null;
  managedUnits: ManagedUnitSummary[];
  evidences: CompletionEvidenceItem[];
}

function readWorkspaceCache(userId?: string): WorkspaceCacheSnapshot | null {
  if (!userId || typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(`${WORKSPACE_CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WorkspaceCacheSnapshot;
    if (!parsed || !Array.isArray(parsed.managedUnits)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeWorkspaceCache(userId: string | undefined, snapshot: WorkspaceCacheSnapshot): void {
  if (!userId || typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(`${WORKSPACE_CACHE_PREFIX}${userId}`, JSON.stringify(snapshot));
  } catch {
    // Ignore quota/private-mode storage errors
  }
}

function clearWorkspaceCache(userId?: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (userId) {
      window.localStorage.removeItem(`${WORKSPACE_CACHE_PREFIX}${userId}`);
    } else {
      for (let i = window.localStorage.length - 1; i >= 0; i--) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith(WORKSPACE_CACHE_PREFIX)) {
          window.localStorage.removeItem(key);
        }
      }
    }
  } catch {
    // Ignore storage errors
  }
}

export function RoomieWorkspaceProvider({ children }: PropsWithChildren) {
  const { state: authState, refreshAccessToken } = useAuth();
  const token = authState.accessToken;
  const userId = authState.user?.id;
  const [household, setHousehold] = useState<MobileHouseholdState | null>(null);
  const [managedUnits, setManagedUnits] = useState<ManagedUnitSummary[]>([]);
  const [evidences, setEvidences] = useState<CompletionEvidenceItem[]>([]);
  const selectedHouseholdIdRef = useRef<string | undefined>(undefined);
  const loadedUserIdRef = useRef<string | undefined>(undefined);
  const refreshSeqRef = useRef<number>(0);
  const [loading, setLoading] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const refreshWorkspace = useCallback(async (preferredHouseholdId?: string) => {
    const seq = ++refreshSeqRef.current;
    if (!token) {
      clearWorkspaceCache();
      setHousehold(null);
      setManagedUnits([]);
      setEvidences([]);
      selectedHouseholdIdRef.current = undefined;
      setHydrated(true);
      return;
    }
    setLoading(true);
    try {
      const targetId = preferredHouseholdId ?? selectedHouseholdIdRef.current;
      const [current, managed] = await Promise.all([
        roomieApi.getCurrentHousehold(token, targetId) as Promise<{
          membership: {
            id: string;
            role: MobileRole;
            participatesInChores: boolean;
            status: 'ACTIVE' | 'PENDING';
          } | null;
          household: { id: string; name: string } | null;
          members?: Array<{
            id: string;
            userId: string;
            displayName?: string | null;
            role: MobileRole;
            participatesInChores: boolean;
            status: 'ACTIVE' | 'PENDING';
          }>;
          chores?: Array<{
            id: string;
            title: string;
            description: string | null;
            effortPoints: number;
            recurrenceType: 'DAILY' | 'WEEKLY' | 'ONCE';
          }>;
          activeInvite?: { code: string } | null;
        }>,
        roomieApi.getManagedHouseholds(token).catch(() => ({ units: [], evidences: [] })) as Promise<{
          units: ManagedUnitSummary[];
          evidences: CompletionEvidenceItem[];
        }>,
      ]);

      if (seq !== refreshSeqRef.current) return;
      setManagedUnits(managed.units ?? []);
      setEvidences(managed.evidences ?? []);

      if (!current.membership || !current.household) {
        setHousehold(null);
        writeWorkspaceCache(userId, {
          household: null,
          managedUnits: managed.units ?? [],
          evidences: managed.evidences ?? [],
        });
        return;
      }

      if (current.membership.status === 'PENDING') {
        setHousehold({
          id: current.household.id,
          name: current.household.name,
          inviteCode: '',
          myMemberId: current.membership.id,
          myRole: current.membership.role,
          membershipStatus: 'PENDING',
          adminParticipatesInChores: false,
          planId: null,
          planStatus: 'NONE',
          approvedMemberIds: [],
          members: [],
          chores: [],
          scheduleBlocks: [],
          aiImportId: null,
          aiPreviewBlocks: null,
          exceptions: [],
          assignments: [],
          previousWeekMissed: [],
          reassignmentRequests: [],
          notifications: [],
        });
        return;
      }

      const hid = current.household.id;
      const mondayIso = getCurrentMondayIso();
      const [schedData, summaryData, planData, fairnessData, changeReqData, notifData] = await Promise.all([
        roomieApi.getMySchedule(token, hid).catch(() => ({ blocks: [], exceptions: [] })) as Promise<{
          blocks: Array<{
            id: string;
            dayOfWeek: number;
            startMinute: number;
            endMinute: number;
            privateLabel: string | null;
            source: 'MANUAL' | 'AI_IMPORT';
          }>;
          exceptions: Array<{
            id: string;
            startDate: string;
            endDate: string;
            reasonType: MobileExceptionReason;
            privateNote: string | null;
          }>;
        }>,
        roomieApi.getHouseholdAvailabilitySummary(token, hid).catch(() => ({ members: [] })) as Promise<{
          members: Array<{ memberId: string; hasSubmittedAvailability: boolean }>;
        }>,
        roomieApi.getLatestPlan(token, hid).catch(() => ({
          plan: null,
          assignments: [],
          approvals: [],
          previousWeekMissed: [],
        })) as Promise<{
          plan: { id: string; status: 'PENDING_APPROVAL' | 'ACTIVE' | 'EXPIRED' } | null;
          assignments: Array<{
            id: string;
            choreId: string;
            assignedMemberId: string | null;
            dueDate: string;
            effortPointsSnapshot: number;
            status: 'PROPOSED' | 'ASSIGNED' | 'COMPLETED' | 'OVERDUE' | 'UNRESOLVED' | 'SKIPPED';
            conflictReason?: string | null;
            proofPhotoUrl?: string | null;
            proofPhotoUrls?: string[];
          }>;
          approvals: Array<{ memberId: string; decision: string }>;
          previousWeekMissed?: Array<{
            id: string;
            choreId: string;
            choreTitle: string;
            assignedMemberId: string | null;
            dueDate: string;
            effortPoints: number;
          }>;
        }>,
        roomieApi.getHouseholdFairness(token, hid, mondayIso).catch(() => ({ fairness: [] })) as Promise<{
          fairness: Array<{ memberId: string; fourWeekActualPlusPlanned: number }>;
        }>,
        roomieApi.listHouseholdChangeRequests(token, hid).catch(() => ({ changeRequests: [] })),
        roomieApi.listNotifications(token).catch(() => ({ notifications: [] })) as Promise<{
          notifications: Array<{ id: string; title: string; body: string; readAt: string | null }>;
        }>,
      ]);

      const choreById = new Map((current.chores ?? []).map((c) => [c.id, c]));
      const pointsByMember = new Map(
        (fairnessData.fairness ?? []).map((f) => [f.memberId, f.fourWeekActualPlusPlanned]),
      );
      const scheduleReadyByMember = new Map(
        (summaryData.members ?? []).map((m) => [m.memberId, m.hasSubmittedAvailability]),
      );

      const adminMember = (current.members ?? []).find((m) => m.role === 'ADMIN');
      const mappedMembers: MobileMember[] = (current.members ?? []).map((m, idx) => ({
        id: m.id,
        name:
          m.displayName ??
          (m.userId === authState.user?.id
            ? authState.user.displayName ?? 'You'
            : m.role === 'ADMIN'
              ? 'Homeowner'
              : `Tenant ${idx + 1}`),
        role: m.role,
        participatesInChores: m.participatesInChores,
        hasSubmittedAvailability: scheduleReadyByMember.get(m.id) ?? false,
        status: m.status,
        fourWeekCompletedPoints: Math.round(pointsByMember.get(m.id) ?? 0),
      }));

      const mappedChores: MobileChore[] = (current.chores ?? []).map((c) => ({
        id: c.id,
        title: c.title,
        description: c.description ?? 'Shared dorm cleaning task',
        effort: pointsToEffort(c.effortPoints),
        points: (c.effortPoints === 3 ? 3 : c.effortPoints === 2 ? 2 : 1) as 1 | 2 | 3,
        recurrence: c.recurrenceType === 'DAILY' ? 'DAILY' : 'WEEKLY',
      }));

      const mappedAssignments: MobileAssignment[] = (planData.assignments ?? []).map((a) => {
        const chore = choreById.get(a.choreId);
        return {
          id: a.id,
          choreTitle: chore?.title ?? 'Shared Cleaning',
          dueDate: a.dueDate,
          dueLabel: formatDueDateWithDay(a.dueDate),
          points: (a.effortPointsSnapshot === 3
            ? 3
            : a.effortPointsSnapshot === 2
              ? 2
              : 1) as 1 | 2 | 3,
          recurrence: chore?.recurrenceType === 'DAILY' ? 'DAILY' : 'WEEKLY',
          assignedMemberId: a.assignedMemberId,
          status:
            a.status === 'COMPLETED'
              ? 'COMPLETED'
              : a.status === 'UNRESOLVED'
                ? 'UNRESOLVED'
                : a.status === 'ASSIGNED'
                  ? 'ASSIGNED'
                  : 'PROPOSED',
          conflictReason: a.conflictReason ?? null,
          proofPhotoUri: a.proofPhotoUrl ?? null,
          proofPhotoUris:
            a.proofPhotoUrls && a.proofPhotoUrls.length > 0
              ? a.proofPhotoUrls
              : a.proofPhotoUrl
                ? [a.proofPhotoUrl]
                : [],
        };
      });

      setHousehold((prev) => {
        const sameHousehold = prev?.id === hid;
        const nextHousehold: MobileHouseholdState = {
          id: hid,
          name: current.household!.name,
          inviteCode: current.activeInvite?.code ?? (sameHousehold ? prev.inviteCode : '') ?? '',
          myMemberId: current.membership!.id,
          myRole: current.membership!.role,
          membershipStatus: 'ACTIVE',
          adminParticipatesInChores: adminMember?.participatesInChores ?? false,
          planId: planData.plan?.id ?? null,
          planStatus:
            planData.plan?.status === 'ACTIVE'
              ? 'ACTIVE'
              : planData.plan?.status === 'PENDING_APPROVAL'
                ? 'PENDING_APPROVAL'
                : 'NONE',
          approvedMemberIds: (planData.approvals ?? [])
            .filter((a) => a.decision === 'APPROVED')
            .map((a) => a.memberId),
          members: mappedMembers,
          chores: mappedChores,
          scheduleBlocks: (schedData.blocks ?? []).map((b) => ({
            id: b.id,
            dayOfWeek: b.dayOfWeek,
            dayLabel: DAY_NAMES[b.dayOfWeek] ?? 'Mon',
            startMinute: b.startMinute,
            endMinute: b.endMinute,
            startTime: minuteToTime(b.startMinute),
            endTime: minuteToTime(b.endMinute),
            privateLabel: b.privateLabel ?? 'Busy',
            source: b.source,
          })),
          aiImportId: sameHousehold ? prev.aiImportId : null,
          aiPreviewBlocks: sameHousehold ? prev.aiPreviewBlocks : null,
          exceptions: (schedData.exceptions ?? []).map((e) => ({
            id: e.id,
            startDate: e.startDate,
            endDate: e.endDate,
            reason: e.reasonType,
            privateNote: e.privateNote ?? '',
          })),
          assignments: mappedAssignments,
          previousWeekMissed: (planData.previousWeekMissed ?? []).map((m) => ({
            ...m,
            dueLabel: formatDueDateWithDay(m.dueDate),
          })),
          reassignmentRequests: (changeReqData.changeRequests ?? [])
            .filter((r) => r.status !== 'EXPIRED')
            .map((r) => ({
              id: r.id,
              assignmentId: r.assignmentId,
              choreTitle: r.choreTitle,
              type: r.type,
              fromMemberId: r.requestedByMemberId,
              toMemberId: r.targetMemberId ?? '',
              proposedDueDate: r.proposedDueDate ?? null,
              reason: r.reason,
              status:
                r.status === 'APPROVED'
                  ? 'APPROVED'
                  : r.status === 'REJECTED'
                    ? 'REJECTED'
                    : 'PENDING',
            })),
          notifications: (notifData.notifications ?? []).map((n) => ({
            id: n.id,
            title: n.title,
            body: n.body,
            read: Boolean(n.readAt),
          })),
        };
        writeWorkspaceCache(userId, {
          household: nextHousehold,
          managedUnits: managed.units ?? [],
          evidences: managed.evidences ?? [],
        });
        return nextHousehold;
      });
    } catch (err) {
      if (err instanceof RoomieApiError && err.status === 401) {
        void refreshAccessToken();
      }
      // Keep previous workspace state instead of crashing with an unhandled rejection
    } finally {
      setLoading(false);
      setHydrated(true);
    }
  }, [token, authState.user?.id, authState.user?.displayName, refreshAccessToken]);

  const selectHousehold = useCallback(
    async (householdId: string) => {
      selectedHouseholdIdRef.current = householdId;
      await refreshWorkspace(householdId);
    },
    [refreshWorkspace],
  );

  useEffect(() => {
    if (!token) {
      loadedUserIdRef.current = undefined;
      void refreshWorkspace();
      return;
    }
    if (loadedUserIdRef.current !== userId) {
      loadedUserIdRef.current = userId;
      const cached = readWorkspaceCache(userId);
      if (cached) {
        setHousehold(cached.household);
        setManagedUnits(cached.managedUnits);
        setEvidences(cached.evidences);
        setHydrated(true);
      } else {
        setHydrated(false);
      }
    }
    void refreshWorkspace();
  }, [token, userId, refreshWorkspace]);

  const requireToken = () => {
    if (!token) throw new Error('Sign in to continue.');
    return token;
  };

  const createHousehold: WorkspaceContextValue['createHousehold'] = async (input) => {
    await roomieApi.createHousehold(requireToken(), input);
    await refreshWorkspace();
  };

  const joinHousehold: WorkspaceContextValue['joinHousehold'] = async (inviteCode) => {
    await roomieApi.joinHousehold(requireToken(), inviteCode);
    await refreshWorkspace();
  };

  const toggleAdminParticipation = async () => {
    if (!household) return;
    await roomieApi.updateHousehold(requireToken(), household.id, {
      adminParticipatesInChores: !household.adminParticipatesInChores,
    });
    await refreshWorkspace();
  };

  const approvePendingMember = async (memberId: string) => {
    if (!household) return;
    await roomieApi.approveJoinRequest(requireToken(), household.id, memberId);
    await refreshWorkspace();
  };

  const addChore: WorkspaceContextValue['addChore'] = async (chore) => {
    if (!household) return;
    await roomieApi.createChore(requireToken(), household.id, {
      title: chore.title,
      description: chore.description,
      effortLevel: chore.effort,
      recurrenceType: chore.recurrence,
      weekdays: chore.recurrence === 'DAILY' ? [0, 1, 2, 3, 4, 5, 6] : [6],
    });
    await refreshWorkspace();
  };

  const startAiSchedulePreview: WorkspaceContextValue['startAiSchedulePreview'] = async (image) => {
    if (!household) return;
    const payload = image ?? {
      mimeType: 'image/png' as const,
      base64Data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    };
    const res = (await roomieApi.extractScheduleFromImage(
      requireToken(),
      household.id,
      payload,
    )) as {
      importId: string;
      preview: {
        blocks: Array<{
          dayOfWeek: number;
          startMinute: number;
          endMinute: number;
          privateLabel?: string | null;
        }>;
      };
    };

    const previewBlocks: MobileScheduleBlock[] = (res.preview?.blocks ?? []).map((b, idx) => ({
      id: `ai-${idx}-${Date.now()}`,
      dayOfWeek: b.dayOfWeek,
      dayLabel: DAY_NAMES[b.dayOfWeek] ?? 'Mon',
      startMinute: b.startMinute,
      endMinute: b.endMinute,
      startTime: minuteToTime(b.startMinute),
      endTime: minuteToTime(b.endMinute),
      privateLabel: b.privateLabel ?? 'Class',
      source: 'AI_IMPORT',
    }));

    setHousehold((prev) =>
      prev ? { ...prev, aiImportId: res.importId, aiPreviewBlocks: previewBlocks } : prev,
    );
  };

  const updateAiPreviewBlock: WorkspaceContextValue['updateAiPreviewBlock'] = (id, patch) => {
    setHousehold((prev) =>
      prev && prev.aiPreviewBlocks
        ? {
            ...prev,
            aiPreviewBlocks: prev.aiPreviewBlocks.map((b) => (b.id === id ? { ...b, ...patch } : b)),
          }
        : prev,
    );
  };

  const removeAiPreviewBlock = (id: string) => {
    setHousehold((prev) =>
      prev && prev.aiPreviewBlocks
        ? { ...prev, aiPreviewBlocks: prev.aiPreviewBlocks.filter((b) => b.id !== id) }
        : prev,
    );
  };

  const confirmAiPreview = async () => {
    if (!household || !household.aiImportId || !household.aiPreviewBlocks) return;
    const blocksPayload = household.aiPreviewBlocks.map((b) => {
      const startMinute = timeToMinute(b.startTime, b.startMinute);
      const endMinute = Math.max(startMinute + 15, timeToMinute(b.endTime, b.endMinute));
      return {
        dayOfWeek: dayLabelToNumber(b.dayLabel),
        startMinute,
        endMinute,
        blockType: 'BUSY',
        privateLabel: b.privateLabel,
        source: 'AI_IMPORT',
      };
    });
    await roomieApi.confirmScheduleImport(
      requireToken(),
      household.id,
      household.aiImportId,
      blocksPayload,
    );
    setHousehold((prev) => (prev ? { ...prev, aiImportId: null, aiPreviewBlocks: null } : prev));
    await refreshWorkspace();
  };

  const discardAiPreview = () => {
    setHousehold((prev) => (prev ? { ...prev, aiImportId: null, aiPreviewBlocks: null } : prev));
  };

  const addManualScheduleBlock: WorkspaceContextValue['addManualScheduleBlock'] = async (block) => {
    if (!household) return;
    const startMinute = timeToMinute(block.startTime, 540);
    const endMinute = Math.max(startMinute + 15, timeToMinute(block.endTime, 660));
    const merged = [
      ...household.scheduleBlocks.map((b) => ({
        dayOfWeek: b.dayOfWeek,
        startMinute: b.startMinute,
        endMinute: b.endMinute,
        blockType: 'BUSY',
        privateLabel: b.privateLabel,
        source: b.source,
      })),
      {
        dayOfWeek: dayLabelToNumber(block.dayLabel),
        startMinute,
        endMinute,
        blockType: 'BUSY',
        privateLabel: block.privateLabel,
        source: 'MANUAL',
      },
    ];
    await roomieApi.saveMySchedule(requireToken(), household.id, merged);
    await refreshWorkspace();
  };

  const addBusyException: WorkspaceContextValue['addBusyException'] = async (exception) => {
    if (!household) return;
    await roomieApi.addScheduleException(requireToken(), household.id, {
      startDate: exception.startDate,
      endDate: exception.endDate,
      reasonType: exception.reason,
      privateNote: exception.privateNote || undefined,
      availabilityOverride: 'UNAVAILABLE',
    });
    await refreshWorkspace();
  };

  const generateWeeklyPlan = async () => {
    if (!household) return;
    await roomieApi.generateWeeklyPlan(requireToken(), household.id, {
      weekStartDate: getTodayLocalIso(),
    });
    await refreshWorkspace();
  };

  const approveWeeklyPlan = async () => {
    if (!household || !household.planId) return;
    await roomieApi.approveWeeklyPlan(requireToken(), household.id, household.planId);
    await refreshWorkspace();
  };

  const sendPlanReminder = async () => {
    if (!household || !household.planId) return;
    await roomieApi.sendPlanReminders(requireToken(), household.id, household.planId);
    await refreshWorkspace();
  };

  const markAssignmentDone: WorkspaceContextValue['markAssignmentDone'] = async (
    assignmentId,
    proofPhotos = null,
  ) => {
    const authToken = requireToken();
    const list = Array.isArray(proofPhotos)
      ? proofPhotos.slice(0, 3)
      : proofPhotos
        ? [proofPhotos]
        : [];
    const uploadedUrls: string[] = [];
    for (const photo of list) {
      if (!photo?.base64Data) continue;
      const uploaded = await roomieApi.uploadProofPhoto(authToken, {
        mimeType: photo.mimeType,
        base64Data: photo.base64Data,
      });
      uploadedUrls.push(uploaded.url);
    }
    await roomieApi.completeAssignment(authToken, assignmentId, {
      proofPhotoUrl: uploadedUrls[0] ?? null,
      proofPhotoUrls: uploadedUrls,
    });
    await refreshWorkspace();
  };

  const getReassignCandidates: WorkspaceContextValue['getReassignCandidates'] = async (
    assignmentId,
  ) => {
    return roomieApi.getReassignCandidates(requireToken(), assignmentId);
  };

  const deferAssignmentToDate: WorkspaceContextValue['deferAssignmentToDate'] = async (
    assignmentId,
    proposedDueDate,
    reason,
  ) => {
    await roomieApi.requestAssignmentChange(requireToken(), assignmentId, {
      type: 'DEFER_NEXT_WEEK',
      proposedDueDate,
      reason,
    });
    await refreshWorkspace();
  };

  const deferAssignmentToNextWeek: WorkspaceContextValue['deferAssignmentToNextWeek'] = async (
    assignmentId,
  ) => {
    const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    await deferAssignmentToDate(
      assignmentId,
      nextWeek,
      'Everyone busy — requesting deferral to next week',
    );
  };

  const requestReassignment: WorkspaceContextValue['requestReassignment'] = async (
    assignmentId,
    toMemberId,
    reason,
  ) => {
    const res = (await roomieApi.requestAssignmentChange(requireToken(), assignmentId, {
      type: 'REASSIGN',
      targetMemberId: toMemberId,
      reason,
    })) as {
      changeRequest?: {
        id: string;
        assignmentId: string;
        requestedByMemberId: string;
        targetMemberId: string | null;
        reason: string;
        status: 'PENDING' | 'APPROVED' | 'REJECTED';
      };
    };
    const cr = res.changeRequest;
    if (cr && cr.targetMemberId) {
      const assignmentTitle =
        household?.assignments.find((a) => a.id === assignmentId)?.choreTitle ?? 'Shared Chore';
      setHousehold((prev) =>
        prev
          ? {
              ...prev,
              reassignmentRequests: [
                {
                  id: cr.id,
                  assignmentId: cr.assignmentId,
                  choreTitle: assignmentTitle,
                  type: 'REASSIGN',
                  fromMemberId: cr.requestedByMemberId,
                  toMemberId: cr.targetMemberId!,
                  proposedDueDate: null,
                  reason: cr.reason,
                  status: cr.status,
                },
                ...prev.reassignmentRequests,
              ],
            }
          : prev,
      );
    }
    await refreshWorkspace();
  };

  const respondReassignment: WorkspaceContextValue['respondReassignment'] = async (
    requestId,
    decision,
  ) => {
    await roomieApi.respondToChangeRequest(requireToken(), requestId, decision);
    setHousehold((prev) =>
      prev
        ? {
            ...prev,
            reassignmentRequests: prev.reassignmentRequests.map((r) =>
              r.id === requestId ? { ...r, status: decision } : r,
            ),
          }
        : prev,
    );
    await refreshWorkspace();
  };

  const leaveHousehold = async () => {
    if (!household) return;
    await roomieApi.leaveHousehold(requireToken(), household.id);
    selectedHouseholdIdRef.current = undefined;
    clearWorkspaceCache(userId);
    setHousehold(null);
    await refreshWorkspace();
  };

  const removeMember = async (memberId: string) => {
    if (!household) return { unresolvedAssignmentsCount: 0 };
    const res = await roomieApi.removeHouseholdMember(requireToken(), household.id, memberId);
    await refreshWorkspace(household.id);
    return { unresolvedAssignmentsCount: res.unresolvedAssignmentsCount ?? 0 };
  };

  const sendChoreReminders = async () => {
    if (!household) return { notifiedCount: 0, reason: 'NO_PLAN' };
    const res = await roomieApi.sendChoreReminders(requireToken(), household.id);
    return { notifiedCount: res.notifiedCount, reason: res.reason };
  };

  const markNotificationRead = async (id: string) => {
    await roomieApi.markNotificationRead(requireToken(), id);
    await refreshWorkspace();
  };

  return (
    <WorkspaceContext.Provider
      value={{
        household,
        managedUnits,
        evidences,
        isHomeowner: managedUnits.length > 0 || household?.myRole === 'ADMIN',
        loading,
        hydrated,
        selectHousehold,
        refreshWorkspace,
        createHousehold,
        joinHousehold,
        toggleAdminParticipation,
        approvePendingMember,
        addChore,
        startAiSchedulePreview,
        updateAiPreviewBlock,
        removeAiPreviewBlock,
        confirmAiPreview,
        discardAiPreview,
        addManualScheduleBlock,
        addBusyException,
        generateWeeklyPlan,
        approveWeeklyPlan,
        sendPlanReminder,
        sendChoreReminders,
        removeMember,
        markAssignmentDone,
        getReassignCandidates,
        deferAssignmentToDate,
        deferAssignmentToNextWeek,
        requestReassignment,
        respondReassignment,
        leaveHousehold,
        markNotificationRead,
      }}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useRoomieWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('RoomieWorkspaceProvider is missing');
  return ctx;
}
