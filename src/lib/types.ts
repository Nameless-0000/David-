import {
  isValidEscalationCategory,
  isValidEscalationStatus,
  isValidPathId,
  isValidQuizAnswers,
  sanitizeCompletedStepIds,
  sanitizeStartStepIndex,
  selectInitialRoadmap,
  type EscalationPayload,
  type ProposedRoadmapAction,
  type QuizAnswers,
  type ResponseType,
  type RoadmapPathId,
} from '../shared/catalog';

export type AppScreen = 'welcome' | 'quiz' | 'roadmap' | 'chat' | 'save' | 'admin';

export interface ActiveRoadmapState {
  pathId: RoadmapPathId;
  startStepIndex: number;
  completedStepIds: string[];
  quizAnswers: QuizAnswers;
  selectionReason: string;
  clarifyingNote: string | null;
  clarifyingNotes: string[];
  stuckCount: number;
}

export interface EscalationRecordItem extends EscalationPayload {
  updatedAtMs: number;
  isUnsynced?: boolean;
}

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  responseType: ResponseType;
  showMentorReferral: boolean;
  verifiedResourceTitles?: string[];
  proposedAction?: ProposedRoadmapAction;
  escalationId?: string;
  actionStatus: 'none' | 'pending' | 'applied' | 'dismissed';
  createdAtMs: number;
  isFailed?: boolean;
  isUnsynced?: boolean;
  safetyNotice?: string;
}

export interface LocalWorkspaceState {
  ownerUid: string | null;
  roadmap: ActiveRoadmapState | null;
  messages: ChatMessageItem[];
  escalations: EscalationRecordItem[];
  lastUpdatedMs: number;
}

const STORAGE_KEY = 'codepath_guide_workspace_v1';

const VALID_ROLES = new Set(['user', 'assistant']);
const VALID_RESPONSE_TYPES = new Set<ResponseType>([
  'guidance',
  'clarify',
  'encourage',
  'out_of_scope',
  'proposal',
  'flagged_for_human',
  'user',
]);
const VALID_ACTION_STATUSES = new Set(['none', 'pending', 'applied', 'dismissed']);

function validateRoadmap(raw: unknown): ActiveRoadmapState | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!isValidPathId(r.pathId) || !isValidQuizAnswers(r.quizAnswers)) {
    return null;
  }
  const selection = selectInitialRoadmap(r.quizAnswers);
  const startStepIndex = sanitizeStartStepIndex(r.pathId, r.startStepIndex);
  const completedStepIds = sanitizeCompletedStepIds(r.pathId, r.completedStepIds);
  const stuckCount =
    typeof r.stuckCount === 'number' && Number.isFinite(r.stuckCount)
      ? Math.max(0, Math.min(100, Math.trunc(r.stuckCount)))
      : 0;
  const selectionReason =
    typeof r.selectionReason === 'string' && r.selectionReason.trim().length > 0
      ? r.selectionReason.trim().slice(0, 600)
      : selection.selectionReason;

  const clarifyingNotes = Array.isArray(r.clarifyingNotes)
    ? r.clarifyingNotes.filter((n): n is string => typeof n === 'string' && n.trim().length > 0).slice(0, 5)
    : typeof r.clarifyingNote === 'string' && r.clarifyingNote.trim().length > 0
      ? [r.clarifyingNote.trim()]
      : selection.clarifyingNotes;

  return {
    pathId: r.pathId,
    startStepIndex,
    completedStepIds,
    quizAnswers: r.quizAnswers,
    selectionReason,
    clarifyingNote: clarifyingNotes[0] ?? null,
    clarifyingNotes,
    stuckCount,
  };
}

function validateMessages(raw: unknown): ChatMessageItem[] {
  if (!Array.isArray(raw)) return [];
  const valid: ChatMessageItem[] = [];
  for (const item of raw.slice(-50)) {
    if (!item || typeof item !== 'object') continue;
    const m = item as Record<string, unknown>;
    if (
      typeof m.id !== 'string' ||
      m.id.length === 0 ||
      typeof m.role !== 'string' ||
      !VALID_ROLES.has(m.role) ||
      typeof m.content !== 'string' ||
      m.content.length === 0
    ) {
      continue;
    }

    const msg: ChatMessageItem = {
      id: m.id.slice(0, 128),
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content.slice(0, 4000),
      responseType:
        typeof m.responseType === 'string' && VALID_RESPONSE_TYPES.has(m.responseType as ResponseType)
          ? (m.responseType as ResponseType)
          : m.role === 'user'
            ? 'user'
            : 'guidance',
      showMentorReferral: Boolean(m.showMentorReferral),
      actionStatus:
        typeof m.actionStatus === 'string' && VALID_ACTION_STATUSES.has(m.actionStatus)
          ? (m.actionStatus as 'none' | 'pending' | 'applied' | 'dismissed')
          : 'none',
      createdAtMs: typeof m.createdAtMs === 'number' && Number.isFinite(m.createdAtMs) ? m.createdAtMs : Date.now(),
      isFailed: Boolean(m.isFailed),
      isUnsynced: Boolean(m.isUnsynced),
    };

    if (Array.isArray(m.verifiedResourceTitles)) {
      msg.verifiedResourceTitles = m.verifiedResourceTitles
        .filter((t): t is string => typeof t === 'string')
        .slice(0, 3);
    }

    if (typeof m.safetyNotice === 'string' && m.safetyNotice.trim().length > 0) {
      msg.safetyNotice = m.safetyNotice.slice(0, 300);
    }

    if (typeof m.escalationId === 'string' && m.escalationId.trim().length > 0) {
      msg.escalationId = m.escalationId.trim().slice(0, 128);
    }

    if (m.proposedAction && typeof m.proposedAction === 'object') {
      const a = m.proposedAction as Record<string, unknown>;
      if (isValidPathId(a.targetPathId) && typeof a.reason === 'string' && a.reason.trim().length > 0) {
        msg.proposedAction = {
          targetPathId: a.targetPathId,
          targetStartStepIndex: sanitizeStartStepIndex(a.targetPathId, a.targetStartStepIndex),
          reason: a.reason.trim().slice(0, 500),
        };
      }
    }

    valid.push(msg);
  }
  return valid;
}

function validateEscalations(raw: unknown): EscalationRecordItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const valid: EscalationRecordItem[] = [];
  for (const item of raw.slice(-50)) {
    if (!item || typeof item !== 'object') continue;
    const e = item as Record<string, unknown>;
    if (
      typeof e.id !== 'string' ||
      e.id.length === 0 ||
      seen.has(e.id) ||
      e.action !== 'flag_for_human' ||
      !isValidEscalationCategory(e.category) ||
      !isValidEscalationStatus(e.status) ||
      typeof e.reason !== 'string' ||
      e.reason.trim().length === 0 ||
      typeof e.context !== 'string' ||
      e.context.trim().length === 0 ||
      typeof e.requiredIntervention !== 'string' ||
      e.requiredIntervention.trim().length === 0 ||
      typeof e.fingerprint !== 'string' ||
      !/^[a-zA-Z0-9_\-]{3,80}$/.test(e.fingerprint)
    ) {
      continue;
    }
    seen.add(e.id);
    const createdAtMs =
      typeof e.createdAtMs === 'number' && Number.isFinite(e.createdAtMs) ? e.createdAtMs : Date.now();
    const updatedAtMs =
      typeof e.updatedAtMs === 'number' && Number.isFinite(e.updatedAtMs) ? e.updatedAtMs : createdAtMs;

    valid.push({
      id: e.id.slice(0, 128),
      action: 'flag_for_human',
      category: e.category,
      reason: e.reason.trim().slice(0, 600),
      context: e.context.trim().slice(0, 600),
      requiredIntervention: e.requiredIntervention.trim().slice(0, 600),
      status: e.status,
      fingerprint: e.fingerprint,
      triggeredBy: e.triggeredBy === 'server_guard' ? 'server_guard' : 'model',
      notificationSent: Boolean(e.notificationSent),
      createdAtMs,
      updatedAtMs,
      isUnsynced: Boolean(e.isUnsynced),
    });
  }
  return valid;
}

export function loadLocalWorkspace(): LocalWorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ownerUid: null, roadmap: null, messages: [], escalations: [], lastUpdatedMs: 0 };
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      ownerUid: typeof parsed.ownerUid === 'string' && parsed.ownerUid.length > 0 ? parsed.ownerUid : null,
      roadmap: validateRoadmap(parsed.roadmap),
      messages: validateMessages(parsed.messages),
      escalations: validateEscalations(parsed.escalations),
      lastUpdatedMs: typeof parsed.lastUpdatedMs === 'number' ? parsed.lastUpdatedMs : 0,
    };
  } catch {
    return { ownerUid: null, roadmap: null, messages: [], escalations: [], lastUpdatedMs: 0 };
  }
}

export function saveLocalWorkspace(state: LocalWorkspaceState): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ownerUid: state.ownerUid,
        roadmap: state.roadmap,
        messages: state.messages.slice(-50),
        escalations: state.escalations.slice(-50),
        lastUpdatedMs: Date.now(),
      })
    );
  } catch {
    // Ignore storage quota errors in restricted browsing contexts
  }
}

export function clearLocalWorkspace(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function makeMessageId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`;
}
