import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  limit,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  isValidEscalationCategory,
  isValidEscalationStatus,
  isValidPathId,
  isValidQuizAnswers,
  isValidSupportMessageRole,
  isValidSupportTicketStatus,
  sanitizeCompletedStepIds,
  sanitizeStartStepIndex,
  type EscalationCategory,
  type EscalationPayload,
  type ProposedRoadmapAction,
  type QuizAnswers,
  type ResponseType,
  type RoadmapPathId,
  type SupportMessageRole,
  type SupportTicketStatus,
} from '../shared/catalog';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', errInfo.operationType, errInfo.path, errInfo.error);
  throw new Error(JSON.stringify(errInfo));
}

// Startup connection verification check
export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await firebaseSignOut(auth);
}

export interface CloudRoadmapRecord {
  ownerId: string;
  pathId: RoadmapPathId;
  startStepIndex: number;
  completedStepIds: string[];
  quizAnswers: QuizAnswers;
  stuckCount: number;
  selectionReason?: string;
}

export interface CloudChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  responseType: ResponseType;
  showMentorReferral: boolean;
  proposedAction?: ProposedRoadmapAction;
  escalationId?: string;
  actionStatus: 'none' | 'pending' | 'applied' | 'dismissed';
  createdAtMs: number;
}

export interface CloudEscalationRecord extends EscalationPayload {
  updatedAtMs: number;
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'msg';
}

export async function ensureUserProfile(user: User): Promise<void> {
  if (!user.email || user.email.trim().length < 3) {
    throw new Error('Your sign-in provider did not supply a verified email address.');
  }

  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const safeEmail = user.email.trim().slice(0, 254);
  const safeName = (user.displayName?.trim() || safeEmail.split('@')[0] || 'Learner').slice(0, 100);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: safeEmail,
        displayName: safeName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        email: safeEmail,
        displayName: safeName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCloudRoadmap(uid: string): Promise<CloudRoadmapRecord | null> {
  const path = `users/${uid}/roadmaps/current`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'roadmaps', 'current'));
    if (!snap.exists()) return null;
    const data = snap.data();

    const quizAnswersCandidate = {
      experience: data.experience,
      goal: data.goal,
      motivation: data.motivation,
      weeklyTime: data.weeklyTime,
      devicePreference: data.devicePreference,
      mainChallenge: data.mainChallenge,
    };

    if (!isValidPathId(data.pathId) || !isValidQuizAnswers(quizAnswersCandidate)) {
      return null;
    }

    const record: CloudRoadmapRecord = {
      ownerId: uid,
      pathId: data.pathId,
      startStepIndex: sanitizeStartStepIndex(data.pathId, data.startStepIndex),
      completedStepIds: sanitizeCompletedStepIds(data.pathId, data.completedStepIds),
      quizAnswers: quizAnswersCandidate,
      stuckCount:
        typeof data.stuckCount === 'number' && Number.isFinite(data.stuckCount)
          ? Math.max(0, Math.min(100, Math.trunc(data.stuckCount)))
          : 0,
    };

    if (typeof data.selectionReason === 'string' && data.selectionReason.trim().length > 0) {
      record.selectionReason = data.selectionReason.trim().slice(0, 600);
    }

    return record;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudRoadmap(
  uid: string,
  roadmap: {
    pathId: RoadmapPathId;
    startStepIndex: number;
    completedStepIds: string[];
    quizAnswers: QuizAnswers;
    stuckCount: number;
    selectionReason?: string;
  }
): Promise<void> {
  const path = `users/${uid}/roadmaps/current`;
  const ref = doc(db, 'users', uid, 'roadmaps', 'current');
  const boundedCompleted = sanitizeCompletedStepIds(roadmap.pathId, roadmap.completedStepIds);
  const safeStartIndex = sanitizeStartStepIndex(roadmap.pathId, roadmap.startStepIndex);
  const safeStuckCount = Math.max(0, Math.min(100, Math.trunc(roadmap.stuckCount)));
  const safeReason = roadmap.selectionReason?.trim().slice(0, 600);

  try {
    const snap = await getDoc(ref);
    const fields: Record<string, unknown> = {
      pathId: roadmap.pathId,
      startStepIndex: safeStartIndex,
      completedStepIds: boundedCompleted,
      experience: roadmap.quizAnswers.experience,
      goal: roadmap.quizAnswers.goal,
      motivation: roadmap.quizAnswers.motivation,
      weeklyTime: roadmap.quizAnswers.weeklyTime,
      devicePreference: roadmap.quizAnswers.devicePreference,
      mainChallenge: roadmap.quizAnswers.mainChallenge,
      stuckCount: safeStuckCount,
      updatedAt: serverTimestamp(),
    };
    if (safeReason && safeReason.length > 0) {
      fields.selectionReason = safeReason;
    }

    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        ...fields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, fields);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCloudCompletedSteps(
  uid: string,
  pathId: RoadmapPathId,
  completedStepIds: string[]
): Promise<void> {
  const path = `users/${uid}/roadmaps/current`;
  try {
    await updateDoc(doc(db, 'users', uid, 'roadmaps', 'current'), {
      completedStepIds: sanitizeCompletedStepIds(pathId, completedStepIds),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadCloudMessages(uid: string): Promise<CloudChatMessage[]> {
  const path = `users/${uid}/messages`;
  try {
    // Load bounded batch, sort chronologically by timestamp, and keep the newest 50
    const q = query(
      collection(db, 'users', uid, 'messages'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const createdAtMs =
          data.createdAt && typeof data.createdAt.toMillis === 'function'
            ? data.createdAt.toMillis()
            : Date.now();
        const msg: CloudChatMessage = {
          id: d.id,
          role: data.role === 'assistant' ? 'assistant' : 'user',
          content: String(data.content ?? '').slice(0, 4000),
          responseType: (data.responseType as ResponseType) ?? 'guidance',
          showMentorReferral: Boolean(data.showMentorReferral),
          actionStatus:
            (data.actionStatus as 'none' | 'pending' | 'applied' | 'dismissed') ?? 'none',
          createdAtMs,
        };
        if (typeof data.escalationId === 'string' && data.escalationId.trim().length > 0) {
          msg.escalationId = sanitizeId(data.escalationId.trim());
        }
        if (
          data.proposedAction &&
          typeof data.proposedAction === 'object' &&
          isValidPathId(data.proposedAction.targetPathId)
        ) {
          msg.proposedAction = {
            targetPathId: data.proposedAction.targetPathId,
            targetStartStepIndex: sanitizeStartStepIndex(
              data.proposedAction.targetPathId,
              data.proposedAction.targetStartStepIndex
            ),
            reason: String(data.proposedAction.reason ?? '').slice(0, 500),
          };
        }
        return msg;
      })
      .sort((a, b) => a.createdAtMs - b.createdAtMs)
      .slice(-50);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudMessage(
  uid: string,
  message: CloudChatMessage
): Promise<void> {
  const id = sanitizeId(message.id);
  const path = `users/${uid}/messages/${id}`;
  const ref = doc(db, 'users', uid, 'messages', id);
  const payload: Record<string, unknown> = {
    ownerId: uid,
    role: message.role,
    content: message.content.trim().slice(0, 4000) || '...',
    responseType: message.responseType,
    showMentorReferral: Boolean(message.showMentorReferral),
    actionStatus: message.actionStatus,
    createdAt: serverTimestamp(),
  };
  if (message.escalationId && message.escalationId.trim().length > 0) {
    payload.escalationId = sanitizeId(message.escalationId.trim());
  }
  if (message.proposedAction && isValidPathId(message.proposedAction.targetPathId)) {
    payload.proposedAction = {
      targetPathId: message.proposedAction.targetPathId,
      targetStartStepIndex: sanitizeStartStepIndex(
        message.proposedAction.targetPathId,
        message.proposedAction.targetStartStepIndex
      ),
      reason: message.proposedAction.reason.slice(0, 500),
    };
  }
  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudMessageActionStatus(
  uid: string,
  messageId: string,
  actionStatus: 'applied' | 'dismissed'
): Promise<void> {
  const id = sanitizeId(messageId);
  const path = `users/${uid}/messages/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'messages', id), {
      actionStatus,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadCloudEscalations(uid: string): Promise<CloudEscalationRecord[]> {
  const path = `users/${uid}/escalations`;
  try {
    const q = query(
      collection(db, 'users', uid, 'escalations'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        if (
          data.action !== 'flag_for_human' ||
          !isValidEscalationCategory(data.category) ||
          !isValidEscalationStatus(data.status) ||
          typeof data.fingerprint !== 'string' ||
          !/^[a-zA-Z0-9_\-]{3,80}$/.test(data.fingerprint)
        ) {
          return null;
        }
        const createdAtMs =
          data.createdAt && typeof data.createdAt.toMillis === 'function'
            ? data.createdAt.toMillis()
            : Date.now();
        const updatedAtMs =
          data.updatedAt && typeof data.updatedAt.toMillis === 'function'
            ? data.updatedAt.toMillis()
            : createdAtMs;
        const record: CloudEscalationRecord = {
          id: d.id,
          action: 'flag_for_human',
          category: data.category,
          reason: String(data.reason ?? '').slice(0, 600),
          context: String(data.context ?? '').slice(0, 600),
          requiredIntervention: String(data.requiredIntervention ?? '').slice(0, 600),
          status: data.status,
          fingerprint: data.fingerprint,
          triggeredBy: data.triggeredBy === 'server_guard' ? 'server_guard' : 'model',
          notificationSent: Boolean(data.notificationSent),
          createdAtMs,
          updatedAtMs,
        };
        return record;
      })
      .filter((r): r is CloudEscalationRecord => r !== null)
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .slice(0, 50);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudEscalation(
  uid: string,
  record: EscalationPayload
): Promise<void> {
  const id = sanitizeId(record.id);
  const path = `users/${uid}/escalations/${id}`;
  const ref = doc(db, 'users', uid, 'escalations', id);
  const safeFingerprint = record.fingerprint.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  try {
    await setDoc(ref, {
      ownerId: uid,
      action: 'flag_for_human',
      category: record.category,
      reason: record.reason.trim().slice(0, 600) || 'Human review requested.',
      context: record.context.trim().slice(0, 600) || 'Triggered in advisor chat.',
      requiredIntervention:
        record.requiredIntervention.trim().slice(0, 600) || 'Clarify or review before proceeding.',
      status: 'pending_human_review',
      fingerprint: safeFingerprint.length >= 3 ? safeFingerprint : 'escalation-0000',
      triggeredBy: record.triggeredBy === 'server_guard' ? 'server_guard' : 'model',
      notificationSent: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function dismissCloudEscalation(
  uid: string,
  escalationId: string
): Promise<void> {
  const id = sanitizeId(escalationId);
  const path = `users/${uid}/escalations/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'escalations', id), {
      status: 'dismissed',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface CloudSupportTicket {
  id: string;
  ownerId: string;
  ownerEmail: string;
  ownerName: string;
  escalationId: string;
  fingerprint: string;
  category: EscalationCategory;
  reason: string;
  context: string;
  requiredIntervention: string;
  status: SupportTicketStatus;
  hasUnreadAdminReply: boolean;
  notificationSent: boolean;
  lastMessagePreview: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CloudSupportMessage {
  id: string;
  ticketId: string;
  ownerId: string;
  senderUid: string;
  senderRole: SupportMessageRole;
  senderLabel: string;
  content: string;
  createdAtMs: number;
}

function mapSupportTicket(id: string, data: Record<string, unknown>): CloudSupportTicket | null {
  if (
    typeof data.ownerId !== 'string' ||
    typeof data.escalationId !== 'string' ||
    typeof data.fingerprint !== 'string' ||
    !isValidEscalationCategory(data.category) ||
    !isValidSupportTicketStatus(data.status)
  ) {
    return null;
  }
  const createdTs = data.createdAt as { toMillis?: () => number } | undefined;
  const updatedTs = data.updatedAt as { toMillis?: () => number } | undefined;
  const createdAtMs =
    createdTs && typeof createdTs.toMillis === 'function' ? createdTs.toMillis() : Date.now();
  const updatedAtMs =
    updatedTs && typeof updatedTs.toMillis === 'function' ? updatedTs.toMillis() : createdAtMs;
  return {
    id,
    ownerId: data.ownerId,
    ownerEmail: String(data.ownerEmail ?? '').slice(0, 254),
    ownerName: String(data.ownerName ?? 'Learner').slice(0, 100),
    escalationId: data.escalationId,
    fingerprint: data.fingerprint,
    category: data.category,
    reason: String(data.reason ?? '').slice(0, 600),
    context: String(data.context ?? '').slice(0, 600),
    requiredIntervention: String(data.requiredIntervention ?? '').slice(0, 600),
    status: data.status,
    hasUnreadAdminReply: Boolean(data.hasUnreadAdminReply),
    notificationSent: Boolean(data.notificationSent),
    lastMessagePreview: String(data.lastMessagePreview ?? '').slice(0, 240),
    createdAtMs,
    updatedAtMs,
  };
}

export function subscribeLearnerSupportTickets(
  uid: string,
  onChange: (tickets: CloudSupportTicket[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'supportTickets'), where('ownerId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const tickets = snap.docs
        .map((d) => mapSupportTicket(d.id, d.data() as Record<string, unknown>))
        .filter((t): t is CloudSupportTicket => t !== null)
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onChange(tickets);
    },
    (err) => {
      console.error('Firestore Error:', OperationType.LIST, 'supportTickets', err.message);
      onError(err);
    }
  );
}

export function subscribeAllSupportTicketsForAdmin(
  onChange: (tickets: CloudSupportTicket[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'supportTickets'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const tickets = snap.docs
        .map((d) => mapSupportTicket(d.id, d.data() as Record<string, unknown>))
        .filter((t): t is CloudSupportTicket => t !== null)
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onChange(tickets);
    },
    (err) => {
      console.error('Firestore Error:', OperationType.LIST, 'supportTickets (admin)', err.message);
      onError(err);
    }
  );
}

export function subscribeSupportMessages(
  ticketId: string,
  isAdminView: boolean,
  ownerUid: string,
  onChange: (messages: CloudSupportMessage[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const safeTicketId = sanitizeId(ticketId);
  const colRef = collection(db, 'supportTickets', safeTicketId, 'messages');
  // For learner reads, always filter by ownerId to satisfy secure list rules; admin reads full thread
  const q = isAdminView
    ? query(colRef, limit(100))
    : query(colRef, where('ownerId', '==', ownerUid), limit(100));

  return onSnapshot(
    q,
    (snap) => {
      const msgs = snap.docs
        .map((d) => {
          const data = d.data();
          if (!isValidSupportMessageRole(data.senderRole)) return null;
          const createdAtMs =
            data.createdAt && typeof data.createdAt.toMillis === 'function'
              ? data.createdAt.toMillis()
              : Date.now();
          return {
            id: d.id,
            ticketId: String(data.ticketId ?? safeTicketId),
            ownerId: String(data.ownerId ?? ''),
            senderUid: String(data.senderUid ?? ''),
            senderRole: data.senderRole,
            senderLabel: String(data.senderLabel ?? 'Message').slice(0, 80),
            content: String(data.content ?? '').slice(0, 2000),
            createdAtMs,
          } satisfies CloudSupportMessage;
        })
        .filter((m): m is CloudSupportMessage => m !== null)
        .sort((a, b) => a.createdAtMs - b.createdAtMs);
      onChange(msgs);
    },
    (err) => {
      console.error(
        'Firestore Error:',
        OperationType.LIST,
        `supportTickets/${safeTicketId}/messages`,
        err.message
      );
      onError(err);
    }
  );
}

export async function createSupportTicketWithHandoff(
  user: User,
  escalation: EscalationPayload,
  initialQuestion: string
): Promise<string> {
  if (!user.email || user.email.trim().length < 3) {
    throw new Error('Your sign-in provider did not supply a verified email address.');
  }
  const ticketId = sanitizeId(`tkt-${escalation.id}`);
  const path = `supportTickets/${ticketId}`;
  const ticketRef = doc(db, 'supportTickets', ticketId);
  const safeEmail = user.email.trim().slice(0, 254);
  const safeName = (user.displayName?.trim() || safeEmail.split('@')[0] || 'Learner').slice(0, 100);
  const safeFingerprint = escalation.fingerprint.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  const cleanQuestion = initialQuestion.trim().slice(0, 1900) || escalation.context.slice(0, 1900);
  const preview = `Redirected to Admin: ${cleanQuestion}`.slice(0, 235);

  try {
    const batch = writeBatch(db);
    batch.set(ticketRef, {
      ownerId: user.uid,
      ownerEmail: safeEmail,
      ownerName: safeName,
      escalationId: sanitizeId(escalation.id),
      fingerprint: safeFingerprint.length >= 3 ? safeFingerprint : 'ticket-0000',
      category: escalation.category,
      reason: escalation.reason.trim().slice(0, 600) || 'Human admin review required.',
      context: escalation.context.trim().slice(0, 600) || 'Redirected from AI advisor.',
      requiredIntervention:
        escalation.requiredIntervention.trim().slice(0, 600) || 'Admin review and answer needed.',
      status: 'pending_admin',
      hasUnreadAdminReply: false,
      notificationSent: false,
      lastMessagePreview: preview,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const handoffMsgId = sanitizeId(`sys-${Date.now()}`);
    batch.set(doc(db, 'supportTickets', ticketId, 'messages', handoffMsgId), {
      ticketId,
      ownerId: user.uid,
      senderUid: user.uid,
      senderRole: 'system',
      senderLabel: 'AI Advisor Handoff',
      content:
        'I could not answer this safely on my own, so I redirected this thread to the human Admin. Waiting for the admin to reply—any response labeled "Admin (Human)" comes directly from the admin, not the AI advisor.',
      createdAt: serverTimestamp(),
    });

    const learnerMsgId = sanitizeId(`lrn-${Date.now() + 1}`);
    batch.set(doc(db, 'supportTickets', ticketId, 'messages', learnerMsgId), {
      ticketId,
      ownerId: user.uid,
      senderUid: user.uid,
      senderRole: 'learner',
      senderLabel: safeName,
      content: cleanQuestion,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return ticketId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function sendLearnerSupportMessage(
  ticketId: string,
  user: User,
  content: string
): Promise<void> {
  const safeTicketId = sanitizeId(ticketId);
  const msgId = sanitizeId(`lrn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
  const clean = content.trim().slice(0, 2000);
  if (!clean) return;
  const safeName = (user.displayName?.trim() || user.email?.split('@')[0] || 'Learner').slice(0, 80);
  const path = `supportTickets/${safeTicketId}/messages/${msgId}`;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'supportTickets', safeTicketId, 'messages', msgId), {
      ticketId: safeTicketId,
      ownerId: user.uid,
      senderUid: user.uid,
      senderRole: 'learner',
      senderLabel: safeName,
      content: clean,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'supportTickets', safeTicketId), {
      status: 'pending_admin',
      hasUnreadAdminReply: false,
      lastMessagePreview: clean.slice(0, 235),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function sendAdminSupportReply(
  ticket: CloudSupportTicket,
  adminUser: User,
  content: string,
  includeHandoffNotice: boolean
): Promise<void> {
  const safeTicketId = sanitizeId(ticket.id);
  const clean = content.trim().slice(0, 2000);
  if (!clean) return;
  const path = `supportTickets/${safeTicketId}`;
  const adminLabel = adminUser.displayName?.trim()
    ? `Admin (${adminUser.displayName.trim().slice(0, 50)})`
    : 'Admin (Human)';

  try {
    const batch = writeBatch(db);
    if (includeHandoffNotice) {
      const noticeId = sanitizeId(`sys-admin-${Date.now()}`);
      batch.set(doc(db, 'supportTickets', safeTicketId, 'messages', noticeId), {
        ticketId: safeTicketId,
        ownerId: ticket.ownerId,
        senderUid: adminUser.uid,
        senderRole: 'system',
        senderLabel: 'AI Advisor Notice',
        content:
          'The human Admin is now replying to your question below. Messages labeled "Admin" come directly from the admin, not the AI advisor.',
        createdAt: serverTimestamp(),
      });
    }

    const msgId = sanitizeId(`adm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
    batch.set(doc(db, 'supportTickets', safeTicketId, 'messages', msgId), {
      ticketId: safeTicketId,
      ownerId: ticket.ownerId,
      senderUid: adminUser.uid,
      senderRole: 'admin',
      senderLabel: adminLabel,
      content: clean,
      createdAt: serverTimestamp(),
    });

    batch.update(doc(db, 'supportTickets', safeTicketId), {
      status: 'admin_replied',
      hasUnreadAdminReply: true,
      lastMessagePreview: `Admin: ${clean}`.slice(0, 235),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function markAdminReplyReadByLearner(ticketId: string): Promise<void> {
  const safeTicketId = sanitizeId(ticketId);
  try {
    await updateDoc(doc(db, 'supportTickets', safeTicketId), {
      hasUnreadAdminReply: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `supportTickets/${safeTicketId}`);
  }
}

export async function resolveSupportTicketByAdmin(
  ticket: CloudSupportTicket
): Promise<void> {
  const safeTicketId = sanitizeId(ticket.id);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'supportTickets', safeTicketId), {
      status: 'resolved',
      hasUnreadAdminReply: false,
      lastMessagePreview: 'Marked resolved by human admin.',
      updatedAt: serverTimestamp(),
    });

    // Best-effort sync to linked escalation record if it still exists and is pending
    const escRef = doc(db, 'users', ticket.ownerId, 'escalations', sanitizeId(ticket.escalationId));
    const escSnap = await getDoc(escRef);
    if (escSnap.exists() && escSnap.data().status === 'pending_human_review') {
      batch.update(escRef, {
        status: 'resolved',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `supportTickets/${safeTicketId}`);
  }
}

export async function dismissSupportTicketByLearner(ticketId: string): Promise<void> {
  const safeTicketId = sanitizeId(ticketId);
  try {
    await updateDoc(doc(db, 'supportTickets', safeTicketId), {
      status: 'dismissed',
      hasUnreadAdminReply: false,
      lastMessagePreview: 'Dismissed by learner.',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `supportTickets/${safeTicketId}`);
  }
}

export async function deleteCloudRoadmapAndMessages(uid: string): Promise<void> {
  const path = `users/${uid}/messages`;
  try {
    // Delete all messages in bounded batches so >50 messages never leave orphans
    while (true) {
      const q = query(
        collection(db, 'users', uid, 'messages'),
        where('ownerId', '==', uid),
        limit(100)
      );
      const snap = await getDocs(q);
      if (snap.empty) break;
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      if (snap.docs.length < 100) break;
    }

    // Delete all escalation records in bounded batches
    while (true) {
      const q = query(
        collection(db, 'users', uid, 'escalations'),
        where('ownerId', '==', uid),
        limit(100)
      );
      const snap = await getDocs(q);
      if (snap.empty) break;
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      if (snap.docs.length < 100) break;
    }

    // Delete learner's support tickets and their messages
    while (true) {
      const tq = query(
        collection(db, 'supportTickets'),
        where('ownerId', '==', uid),
        limit(25)
      );
      const tSnap = await getDocs(tq);
      if (tSnap.empty) break;
      for (const ticketDoc of tSnap.docs) {
        while (true) {
          const mq = query(
            collection(db, 'supportTickets', ticketDoc.id, 'messages'),
            where('ownerId', '==', uid),
            limit(100)
          );
          const mSnap = await getDocs(mq);
          if (mSnap.empty) break;
          const mBatch = writeBatch(db);
          mSnap.docs.forEach((d) => mBatch.delete(d.ref));
          await mBatch.commit();
          if (mSnap.docs.length < 100) break;
        }
        const tBatch = writeBatch(db);
        tBatch.delete(ticketDoc.ref);
        await tBatch.commit();
      }
      if (tSnap.docs.length < 25) break;
    }

    const roadmapRef = doc(db, 'users', uid, 'roadmaps', 'current');
    const roadmapSnap = await getDoc(roadmapRef);
    if (roadmapSnap.exists()) {
      const batch = writeBatch(db);
      batch.delete(roadmapRef);
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
