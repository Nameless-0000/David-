import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AlertCircle } from 'lucide-react';
import {
  APPROVED_ROADMAPS,
  isBootstrappedAdminUser,
  selectInitialRoadmap,
  type EscalationPayload,
  type ProposedRoadmapAction,
  type QuizAnswers,
  type ResponseType,
} from './shared/catalog';
import {
  auth,
  createSupportTicketWithHandoff,
  deleteCloudRoadmapAndMessages,
  dismissCloudEscalation,
  ensureUserProfile,
  loadCloudEscalations,
  loadCloudMessages,
  loadCloudRoadmap,
  saveCloudEscalation,
  saveCloudMessage,
  saveCloudRoadmap,
  signInWithGoogle,
  signOutUser,
  subscribeLearnerSupportTickets,
  testFirestoreConnection,
  updateCloudCompletedSteps,
  updateCloudMessageActionStatus,
  type CloudSupportTicket,
} from './lib/firebase';
import {
  clearLocalWorkspace,
  loadLocalWorkspace,
  makeMessageId,
  saveLocalWorkspace,
  type ActiveRoadmapState,
  type AppScreen,
  type ChatMessageItem,
  type EscalationRecordItem,
} from './lib/types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopNav } from './components/TopNav';
import { WelcomeScreen } from './components/WelcomeScreen';
import { QuizScreen } from './components/QuizScreen';
import { RoadmapScreen } from './components/RoadmapScreen';
import { ChatScreen } from './components/ChatScreen';
import { SaveProgressScreen } from './components/SaveProgressScreen';
import { AdminInboxScreen } from './components/AdminInboxScreen';

function CodePathApp() {
  const initialLocal = useRef(loadLocalWorkspace());

  const [screen, setScreen] = useState<AppScreen>('welcome');
  const [roadmap, setRoadmap] = useState<ActiveRoadmapState | null>(initialLocal.current.roadmap);
  const [messages, setMessages] = useState<ChatMessageItem[]>(initialLocal.current.messages);
  const [escalations, setEscalations] = useState<EscalationRecordItem[]>(
    initialLocal.current.escalations
  );
  const [workspaceOwnerUid, setWorkspaceOwnerUid] = useState<string | null>(
    initialLocal.current.ownerUid
  );
  const [prefillPrompt, setPrefillPrompt] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const [supportTickets, setSupportTickets] = useState<CloudSupportTicket[]>([]);
  const [activeSupportTicketId, setActiveSupportTicketId] = useState<string | null>(null);
  const [openAdminTabSignal, setOpenAdminTabSignal] = useState(0);

  // Keep latest messages/roadmap/escalations/tickets in refs to avoid stale closures on async chat requests
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const roadmapRef = useRef(roadmap);
  roadmapRef.current = roadmap;
  const escalationsRef = useRef(escalations);
  escalationsRef.current = escalations;
  const supportTicketsRef = useRef(supportTickets);
  supportTicketsRef.current = supportTickets;
  const recentFailureCountRef = useRef(0);

  const isAdmin = isBootstrappedAdminUser(user?.email, user?.emailVerified);

  // Verify Firestore connectivity on boot
  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  // Persist local workspace copy tagged with its owner UID (null for guest)
  useEffect(() => {
    saveLocalWorkspace({
      ownerUid: workspaceOwnerUid,
      roadmap,
      messages,
      escalations,
      lastUpdatedMs: Date.now(),
    });
  }, [workspaceOwnerUid, roadmap, messages, escalations]);

  const hydrateFromCloud = useCallback(async (signedInUser: User) => {
    setIsSyncing(true);
    setAuthError(null);
    setSyncError(null);
    try {
      await ensureUserProfile(signedInUser);
      const [cloudRoadmap, cloudMessages, cloudEscalations] = await Promise.all([
        loadCloudRoadmap(signedInUser.uid),
        loadCloudMessages(signedInUser.uid),
        loadCloudEscalations(signedInUser.uid),
      ]);

      const localSnapshot = loadLocalWorkspace();
      // Only migrate local data if it belongs to a guest session or this exact signed-in account
      const canUploadLocal =
        localSnapshot.ownerUid === null || localSnapshot.ownerUid === signedInUser.uid;

      if (cloudRoadmap) {
        const selection = selectInitialRoadmap(cloudRoadmap.quizAnswers);
        setRoadmap({
          pathId: cloudRoadmap.pathId,
          startStepIndex: cloudRoadmap.startStepIndex,
          completedStepIds: cloudRoadmap.completedStepIds,
          quizAnswers: cloudRoadmap.quizAnswers,
          selectionReason: cloudRoadmap.selectionReason ?? selection.selectionReason,
          clarifyingNote: selection.clarifyingNote,
          clarifyingNotes: selection.clarifyingNotes,
          stuckCount: cloudRoadmap.stuckCount,
        });
      } else if (canUploadLocal && localSnapshot.roadmap) {
        await saveCloudRoadmap(signedInUser.uid, {
          pathId: localSnapshot.roadmap.pathId,
          startStepIndex: localSnapshot.roadmap.startStepIndex,
          completedStepIds: localSnapshot.roadmap.completedStepIds,
          quizAnswers: localSnapshot.roadmap.quizAnswers,
          stuckCount: localSnapshot.roadmap.stuckCount,
          selectionReason: localSnapshot.roadmap.selectionReason,
        });
        setRoadmap(localSnapshot.roadmap);
      } else {
        // Prevent leaking a different account's leftover local state into this user's session
        setRoadmap(null);
      }

      if (cloudMessages.length > 0) {
        setMessages(cloudMessages.map((m) => ({ ...m, isUnsynced: false, isFailed: false })));
      } else if (canUploadLocal && localSnapshot.messages.length > 0) {
        const toUpload = localSnapshot.messages.filter((m) => !m.isFailed).slice(-50);
        const failedIds = new Set<string>();
        for (const msg of toUpload) {
          try {
            await saveCloudMessage(signedInUser.uid, msg);
          } catch {
            failedIds.add(msg.id);
          }
        }
        setMessages(
          toUpload.map((m) => ({
            ...m,
            isUnsynced: failedIds.has(m.id),
          }))
        );
        if (failedIds.size > 0) {
          setSyncError(
            `${failedIds.size} ${failedIds.size === 1 ? 'message' : 'messages'} could not be synced yet. Use Sync now on the Account page to retry.`
          );
        }
      } else {
        setMessages([]);
      }

      if (cloudEscalations.length > 0) {
        setEscalations(cloudEscalations.map((e) => ({ ...e, isUnsynced: false })));
      } else if (canUploadLocal && localSnapshot.escalations.length > 0) {
        const toUpload = localSnapshot.escalations.slice(-50);
        const failedEscIds = new Set<string>();
        for (const esc of toUpload) {
          try {
            await saveCloudEscalation(signedInUser.uid, esc);
          } catch {
            failedEscIds.add(esc.id);
          }
        }
        setEscalations(
          toUpload.map((e) => ({
            ...e,
            isUnsynced: failedEscIds.has(e.id),
          }))
        );
        if (failedEscIds.size > 0) {
          setSyncError(
            `${failedEscIds.size} escalation ${failedEscIds.size === 1 ? 'record' : 'records'} could not be synced yet. Use Sync now to retry.`
          );
        }
      } else {
        setEscalations([]);
      }

      setWorkspaceOwnerUid(signedInUser.uid);
      setLastSyncedAt(Date.now());
    } catch (err) {
      console.error('Failed to sync account data:', err);
      setAuthError('We could not finish syncing your account data right now. Please try Sync now.');
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Auth readiness gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void hydrateFromCloud(nextUser);
      }
    });
    return unsubscribe;
  }, [hydrateFromCloud]);

  // Live subscription to the signed-in learner's Admin Support tickets
  useEffect(() => {
    if (!authReady || !user) {
      setSupportTickets([]);
      setActiveSupportTicketId(null);
      return;
    }
    const unsub = subscribeLearnerSupportTickets(
      user.uid,
      (nextTickets) => {
        setSupportTickets(nextTickets);
        setActiveSupportTicketId((prev) =>
          prev && nextTickets.some((t) => t.id === prev) ? prev : nextTickets[0]?.id ?? null
        );
      },
      (err) => {
        console.error('Support ticket subscription error:', err);
      }
    );
    return unsub;
  }, [authReady, user?.uid]);

  const handleNavigate = (target: AppScreen) => {
    if (target === 'admin' && !isAdmin) {
      setScreen(roadmap ? 'roadmap' : 'welcome');
    } else if ((target === 'roadmap' || target === 'chat') && !roadmap) {
      setScreen('quiz');
    } else {
      setScreen(target);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompleteQuiz = async (answers: QuizAnswers) => {
    const selection = selectInitialRoadmap(answers);
    const prev = roadmapRef.current;
    const isSamePath = prev && prev.pathId === selection.pathId;
    const nextRoadmap: ActiveRoadmapState = {
      pathId: selection.pathId,
      startStepIndex: selection.startStepIndex,
      completedStepIds: isSamePath ? prev.completedStepIds : [],
      quizAnswers: answers,
      selectionReason: selection.selectionReason,
      clarifyingNote: selection.clarifyingNote,
      clarifyingNotes: selection.clarifyingNotes,
      // Keep prior stuckCount so retaking the quiz doesn't silently hide repeated frustration
      stuckCount: prev ? prev.stuckCount : 0,
    };
    setRoadmap(nextRoadmap);
    setScreen('roadmap');
    setSyncError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (user) {
      try {
        await ensureUserProfile(user);
        await saveCloudRoadmap(user.uid, {
          pathId: nextRoadmap.pathId,
          startStepIndex: nextRoadmap.startStepIndex,
          completedStepIds: nextRoadmap.completedStepIds,
          quizAnswers: nextRoadmap.quizAnswers,
          stuckCount: nextRoadmap.stuckCount,
          selectionReason: nextRoadmap.selectionReason,
        });
        setLastSyncedAt(Date.now());
      } catch (err) {
        console.error('Failed to save roadmap to cloud:', err);
        setSyncError('Your updated roadmap is saved in this browser, but cloud sync failed. Click Sync now on the Account page to retry.');
      }
    }
  };

  const handleToggleStep = async (stepId: string) => {
    const current = roadmapRef.current;
    if (!current) return;
    const exists = current.completedStepIds.includes(stepId);
    const nextCompleted = exists
      ? current.completedStepIds.filter((id) => id !== stepId)
      : [...current.completedStepIds, stepId];

    // Completing a new step resets stuckCount so mentor referrals reflect current progress
    const nextStuckCount = !exists ? 0 : current.stuckCount;
    const updated: ActiveRoadmapState = {
      ...current,
      completedStepIds: nextCompleted,
      stuckCount: nextStuckCount,
    };
    setRoadmap(updated);
    setSyncError(null);

    if (user) {
      try {
        if (!exists && current.stuckCount > 0) {
          await saveCloudRoadmap(user.uid, {
            pathId: updated.pathId,
            startStepIndex: updated.startStepIndex,
            completedStepIds: updated.completedStepIds,
            quizAnswers: updated.quizAnswers,
            stuckCount: updated.stuckCount,
            selectionReason: updated.selectionReason,
          });
        } else {
          await updateCloudCompletedSteps(user.uid, updated.pathId, nextCompleted);
        }
        setLastSyncedAt(Date.now());
      } catch (err) {
        console.error('Failed to update checklist in cloud:', err);
        setSyncError('Your checkbox change is saved in this browser, but could not sync to your account. Please retry via Sync now.');
      }
    }
  };

  const handleAskAboutStep = (prompt: string) => {
    setPrefillPrompt(prompt);
    setScreen('chat');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSendMessage = async (text: string, retryMessageId?: string) => {
    const currentRoadmap = roadmapRef.current;
    if (!currentRoadmap) return;
    setChatError(null);
    setSyncError(null);

    const historyForApi = messagesRef.current
      .filter((m) => !m.isFailed && m.id !== retryMessageId)
      .slice(-8)
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));

    let userMsgId = retryMessageId ?? makeMessageId('user');
    const userMsg: ChatMessageItem = {
      id: userMsgId,
      role: 'user',
      content: text,
      responseType: 'user',
      showMentorReferral: false,
      actionStatus: 'none',
      createdAtMs: Date.now(),
      isFailed: false,
      isUnsynced: Boolean(user),
    };

    if (retryMessageId) {
      setMessages((prev) =>
        prev.map((m) => (m.id === retryMessageId ? { ...m, isFailed: false } : m))
      );
    } else {
      setMessages((prev) => [...prev, userMsg]);
    }
    setIsSendingChat(true);

    const recordEscalationIfNew = (
      incomingEsc: EscalationPayload | null | undefined
    ): EscalationRecordItem | null => {
      if (!incomingEsc) return null;
      const existingUnresolved = escalationsRef.current.find(
        (e) => e.status === 'pending_human_review' && e.fingerprint === incomingEsc.fingerprint
      );
      if (existingUnresolved || incomingEsc.isDuplicate) {
        return existingUnresolved ?? null;
      }
      const nextItem: EscalationRecordItem = {
        ...incomingEsc,
        status: 'pending_human_review',
        notificationSent: false,
        updatedAtMs: incomingEsc.createdAtMs,
        isUnsynced: Boolean(user),
      };
      setEscalations((prev) => [nextItem, ...prev.filter((e) => e.id !== nextItem.id)].slice(0, 50));
      return nextItem;
    };

    try {
      const unresolvedFingerprints = escalationsRef.current
        .filter((e) => e.status === 'pending_human_review')
        .map((e) => e.fingerprint)
        .slice(0, 20);

      const response = await fetch('/api/agent/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          quizAnswers: currentRoadmap.quizAnswers,
          roadmap: {
            pathId: currentRoadmap.pathId,
            startStepIndex: currentRoadmap.startStepIndex,
            completedStepIds: currentRoadmap.completedStepIds,
          },
          stuckCount: currentRoadmap.stuckCount,
          recentFailureCount: recentFailureCountRef.current,
          unresolvedEscalationFingerprints: unresolvedFingerprints,
          history: historyForApi,
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        reply?: string;
        responseType?: ResponseType;
        nextStuckCount?: number;
        showMentorReferral?: boolean;
        verifiedResourceTitles?: string[];
        proposedAction?: ProposedRoadmapAction | null;
        escalation?: EscalationPayload | null;
        safetyNotice?: string | null;
      };

      if (!response.ok || data.error || !data.reply) {
        recentFailureCountRef.current = Math.min(20, recentFailureCountRef.current + 1);
        const errorEsc = recordEscalationIfNew(data.escalation);
        if (errorEsc && user && errorEsc.isUnsynced) {
          try {
            await saveCloudEscalation(user.uid, errorEsc);
            setEscalations((prev) =>
              prev.map((e) => (e.id === errorEsc.id ? { ...e, isUnsynced: false } : e))
            );
          } catch {
            // Will remain marked isUnsynced for Sync now
          }
        }
        setMessages((prev) =>
          prev.map((m) => (m.id === userMsgId ? { ...m, isFailed: true, isUnsynced: false } : m))
        );
        setChatError(data.error || 'Could not reach the roadmap advisor. Please try again.');
        return;
      }

      recentFailureCountRef.current = 0;

      const resolvedEscalation = recordEscalationIfNew(data.escalation);
      const isNewEscalation =
        Boolean(data.escalation) &&
        !data.escalation?.isDuplicate &&
        resolvedEscalation !== null &&
        resolvedEscalation.id === data.escalation?.id;

      const assistantMsg: ChatMessageItem = {
        id: makeMessageId('assistant'),
        role: 'assistant',
        content: data.reply,
        responseType: data.responseType || 'guidance',
        showMentorReferral: Boolean(data.showMentorReferral),
        verifiedResourceTitles: Array.isArray(data.verifiedResourceTitles)
          ? data.verifiedResourceTitles
          : [],
        proposedAction: data.proposedAction ?? undefined,
        escalationId: resolvedEscalation?.id,
        actionStatus: data.proposedAction ? 'pending' : 'none',
        createdAtMs: Date.now(),
        isUnsynced: Boolean(user),
        safetyNotice: data.safetyNotice ?? undefined,
      };

      setMessages((prev) => [
        ...prev.map((m) => (m.id === userMsgId ? { ...m, isFailed: false } : m)),
        assistantMsg,
      ]);

      const nextStuck =
        typeof data.nextStuckCount === 'number' ? data.nextStuckCount : currentRoadmap.stuckCount;
      let latestRoadmap = currentRoadmap;
      if (nextStuck !== currentRoadmap.stuckCount) {
        latestRoadmap = { ...currentRoadmap, stuckCount: nextStuck };
        setRoadmap(latestRoadmap);
      }

      if (user) {
        try {
          await Promise.all([
            saveCloudMessage(user.uid, userMsg),
            saveCloudMessage(user.uid, assistantMsg),
            ...(isNewEscalation && resolvedEscalation
              ? [saveCloudEscalation(user.uid, resolvedEscalation)]
              : []),
            ...(nextStuck !== currentRoadmap.stuckCount
              ? [
                  saveCloudRoadmap(user.uid, {
                    pathId: latestRoadmap.pathId,
                    startStepIndex: latestRoadmap.startStepIndex,
                    completedStepIds: latestRoadmap.completedStepIds,
                    quizAnswers: latestRoadmap.quizAnswers,
                    stuckCount: latestRoadmap.stuckCount,
                    selectionReason: latestRoadmap.selectionReason,
                  }),
                ]
              : []),
          ]);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === userMsgId || m.id === assistantMsg.id
                ? { ...m, isUnsynced: false }
                : m
            )
          );
          if (isNewEscalation && resolvedEscalation) {
            setEscalations((prev) =>
              prev.map((e) => (e.id === resolvedEscalation.id ? { ...e, isUnsynced: false } : e))
            );
          }
          setLastSyncedAt(Date.now());
        } catch (err) {
          console.error('Could not save chat messages to cloud:', err);
          setSyncError(
            'Your latest chat messages are saved in this browser, but could not sync to your account. Use Sync now to retry.'
          );
        }
      }

      // Redirect to the Admin Support chat bar whenever the AI flags a request for human intervention
      if (data.responseType === 'flagged_for_human' && resolvedEscalation) {
        const existingTicket = supportTicketsRef.current.find(
          (t) =>
            t.escalationId === resolvedEscalation.id ||
            ((t.status === 'pending_admin' || t.status === 'admin_replied') &&
              t.fingerprint === resolvedEscalation.fingerprint)
        );
        if (existingTicket) {
          setActiveSupportTicketId(existingTicket.id);
        } else if (user) {
          try {
            await ensureUserProfile(user);
            const ticketId = await createSupportTicketWithHandoff(user, resolvedEscalation, text);
            setActiveSupportTicketId(ticketId);
          } catch (err) {
            console.error('Could not open Admin Support ticket automatically:', err);
            setSyncError(
              'The AI flagged this question, but opening the Admin Support ticket failed. You can retry inside the Admin chat tab.'
            );
          }
        }
        setOpenAdminTabSignal((n) => n + 1);
      }
    } catch {
      recentFailureCountRef.current = Math.min(20, recentFailureCountRef.current + 1);
      setMessages((prev) =>
        prev.map((m) => (m.id === userMsgId ? { ...m, isFailed: true, isUnsynced: false } : m))
      );
      setChatError('Network issue reaching the roadmap advisor. Please check your connection and retry.');
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleSendLocalEscalationToAdmin = async (escalation: EscalationRecordItem) => {
    if (!user) return;
    setSyncError(null);
    const existingTicket = supportTicketsRef.current.find(
      (t) => t.escalationId === escalation.id
    );
    if (existingTicket) {
      setActiveSupportTicketId(existingTicket.id);
      return;
    }
    await ensureUserProfile(user);
    if (escalation.isUnsynced) {
      try {
        await saveCloudEscalation(user.uid, escalation);
        setEscalations((prev) =>
          prev.map((e) => (e.id === escalation.id ? { ...e, isUnsynced: false } : e))
        );
      } catch {
        // Proceed with ticket creation using the escalation details
      }
    }
    const ticketId = await createSupportTicketWithHandoff(
      user,
      escalation,
      escalation.context
    );
    setActiveSupportTicketId(ticketId);
  };

  const handleApplyProposal = async (
    messageId: string,
    action: ProposedRoadmapAction
  ) => {
    const current = roadmapRef.current;
    if (!current) return;
    setSyncError(null);

    const targetPath = APPROVED_ROADMAPS[action.targetPathId];
    const nextGoal =
      action.targetPathId === 'mobile-react-native' && current.quizAnswers.goal === 'both'
        ? 'both'
        : targetPath.category === 'Web'
          ? 'web'
          : 'mobile';
    const nextDevice =
      action.targetPathId === 'mobile-kotlin'
        ? 'android'
        : action.targetPathId === 'mobile-swift'
          ? 'iphone'
          : action.targetPathId === 'mobile-react-native'
            ? 'unsure'
            : current.quizAnswers.devicePreference;

    const nextAnswers: QuizAnswers = {
      ...current.quizAnswers,
      goal: nextGoal,
      devicePreference: nextDevice,
    };
    const selection = selectInitialRoadmap(nextAnswers);

    const updatedRoadmap: ActiveRoadmapState = {
      ...current,
      pathId: action.targetPathId,
      startStepIndex: action.targetStartStepIndex,
      completedStepIds:
        current.pathId === action.targetPathId ? current.completedStepIds : [],
      selectionReason: `Updated with your advisor: ${action.reason}`.slice(0, 600),
      clarifyingNote: selection.clarifyingNote,
      clarifyingNotes: selection.clarifyingNotes,
      quizAnswers: nextAnswers,
    };

    if (user) {
      try {
        await Promise.all([
          saveCloudRoadmap(user.uid, {
            pathId: updatedRoadmap.pathId,
            startStepIndex: updatedRoadmap.startStepIndex,
            completedStepIds: updatedRoadmap.completedStepIds,
            quizAnswers: updatedRoadmap.quizAnswers,
            stuckCount: updatedRoadmap.stuckCount,
            selectionReason: updatedRoadmap.selectionReason,
          }),
          updateCloudMessageActionStatus(user.uid, messageId, 'applied'),
        ]);
        setRoadmap(updatedRoadmap);
        setMessages((prev) =>
          prev.map((m) => (m.id === messageId ? { ...m, actionStatus: 'applied' } : m))
        );
        setLastSyncedAt(Date.now());
      } catch (err) {
        console.error('Failed to persist roadmap switch:', err);
        setSyncError('Could not save the roadmap change to your account. Please try again in a moment.');
      }
      return;
    }

    setRoadmap(updatedRoadmap);
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, actionStatus: 'applied' } : m))
    );
  };

  const handleDismissProposal = async (messageId: string) => {
    setSyncError(null);
    if (user) {
      try {
        await updateCloudMessageActionStatus(user.uid, messageId, 'dismissed');
        setMessages((prev) =>
          prev.map((m) => (m.id === messageId ? { ...m, actionStatus: 'dismissed' } : m))
        );
        setLastSyncedAt(Date.now());
      } catch (err) {
        console.error('Failed to dismiss proposal in cloud:', err);
        setSyncError('Could not update that proposal status in your account. Please try again.');
      }
      return;
    }

    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, actionStatus: 'dismissed' } : m))
    );
  };

  const handleDismissEscalation = async (escalationId: string) => {
    const target = escalationsRef.current.find((e) => e.id === escalationId);
    if (!target || target.status !== 'pending_human_review') return;
    setSyncError(null);
    const updatedAtMs = Date.now();
    if (user) {
      try {
        await dismissCloudEscalation(user.uid, escalationId);
        setEscalations((prev) =>
          prev.map((e) =>
            e.id === escalationId
              ? { ...e, status: 'dismissed', updatedAtMs, isUnsynced: false }
              : e
          )
        );
        setLastSyncedAt(updatedAtMs);
      } catch (err) {
        console.error('Failed to dismiss escalation in cloud:', err);
        setSyncError('Could not dismiss that escalation flag in your account. Please try again.');
      }
      return;
    }

    setEscalations((prev) =>
      prev.map((e) =>
        e.id === escalationId ? { ...e, status: 'dismissed', updatedAtMs } : e
      )
    );
  };

  const handleSignIn = async () => {
    setAuthError(null);
    setSyncError(null);
    setIsSyncing(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err ? String(err.code) : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Sign-in was cancelled. You can try again anytime.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Your browser blocked the sign-in window. Please allow pop-ups for this site and try again.');
      } else {
        setAuthError('Could not complete Google sign-in right now. Please try again.');
      }
      setIsSyncing(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    setSyncError(null);
    try {
      await signOutUser();
      // Clear local session data so shared browsers never leak one user's data into another account
      clearLocalWorkspace();
      setWorkspaceOwnerUid(null);
      setRoadmap(null);
      setMessages([]);
      setEscalations([]);
      setSupportTickets([]);
      setActiveSupportTicketId(null);
      setOpenAdminTabSignal(0);
      recentFailureCountRef.current = 0;
      setPrefillPrompt(null);
      setChatError(null);
      setLastSyncedAt(null);
      setScreen('welcome');
    } catch {
      setAuthError('Could not sign out right now. Please try again.');
    }
  };

  const handleSyncNow = async () => {
    if (!user) return;
    setIsSyncing(true);
    setAuthError(null);
    setSyncError(null);
    try {
      await ensureUserProfile(user);
      if (roadmapRef.current) {
        await saveCloudRoadmap(user.uid, {
          pathId: roadmapRef.current.pathId,
          startStepIndex: roadmapRef.current.startStepIndex,
          completedStepIds: roadmapRef.current.completedStepIds,
          quizAnswers: roadmapRef.current.quizAnswers,
          stuckCount: roadmapRef.current.stuckCount,
          selectionReason: roadmapRef.current.selectionReason,
        });
      }

      const unsynced = messagesRef.current.filter((m) => m.isUnsynced && !m.isFailed);
      const syncedIds = new Set<string>();
      for (const msg of unsynced) {
        await saveCloudMessage(user.uid, msg);
        syncedIds.add(msg.id);
      }

      if (syncedIds.size > 0) {
        setMessages((prev) =>
          prev.map((m) => (syncedIds.has(m.id) ? { ...m, isUnsynced: false } : m))
        );
      }

      const unsyncedEsc = escalationsRef.current.filter((e) => e.isUnsynced);
      const syncedEscIds = new Set<string>();
      for (const esc of unsyncedEsc) {
        await saveCloudEscalation(user.uid, esc);
        syncedEscIds.add(esc.id);
      }

      if (syncedEscIds.size > 0) {
        setEscalations((prev) =>
          prev.map((e) => (syncedEscIds.has(e.id) ? { ...e, isUnsynced: false } : e))
        );
      }

      setLastSyncedAt(Date.now());
    } catch {
      setAuthError('Could not sync everything to your account right now. Please try again.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleResetAll = async () => {
    setIsSyncing(true);
    setAuthError(null);
    setSyncError(null);
    try {
      if (user) {
        await deleteCloudRoadmapAndMessages(user.uid);
      }
      clearLocalWorkspace();
      setRoadmap(null);
      setMessages([]);
      setEscalations([]);
      setSupportTickets([]);
      setActiveSupportTicketId(null);
      setOpenAdminTabSignal(0);
      recentFailureCountRef.current = 0;
      setPrefillPrompt(null);
      setChatError(null);
      setScreen('welcome');
    } catch {
      setAuthError('Could not reset saved progress. Please try again.');
    } finally {
      setIsSyncing(false);
    }
  };

  const activePath = roadmap ? APPROVED_ROADMAPS[roadmap.pathId] : null;
  const completedCount =
    roadmap && activePath
      ? activePath.steps.filter((s) => roadmap.completedStepIds.includes(s.id)).length
      : 0;
  const unsyncedCount = user
    ? messages.filter((m) => m.isUnsynced && !m.isFailed).length +
      escalations.filter((e) => e.isUnsynced).length
    : 0;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopNav
        currentScreen={screen}
        hasRoadmap={roadmap !== null}
        userDisplayName={user?.displayName ?? user?.email ?? null}
        isAdmin={isAdmin}
        onNavigate={handleNavigate}
      />

      {syncError && (
        <div
          role="alert"
          className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 lg:px-8 py-2.5"
        >
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-4 text-xs sm:text-sm text-amber-900">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-700" />
              <span>{syncError}</span>
            </div>
            <button
              type="button"
              onClick={() => setSyncError(null)}
              className="font-semibold underline shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="flex-1">
        {screen === 'welcome' && (
          <WelcomeScreen
            hasRoadmap={roadmap !== null}
            activePathTitle={activePath?.title ?? null}
            completedCount={completedCount}
            totalSteps={activePath?.steps.length ?? 0}
            onStartQuiz={() => handleNavigate('quiz')}
            onNavigate={handleNavigate}
          />
        )}

        {screen === 'quiz' && (
          <QuizScreen
            initialAnswers={roadmap?.quizAnswers ?? null}
            onComplete={(answers) => void handleCompleteQuiz(answers)}
            onCancel={() => handleNavigate(roadmap ? 'roadmap' : 'welcome')}
          />
        )}

        {screen === 'roadmap' && roadmap && (
          <RoadmapScreen
            roadmap={roadmap}
            isSignedIn={user !== null}
            onToggleStep={(id) => void handleToggleStep(id)}
            onAskAboutStep={handleAskAboutStep}
            onRetakeQuiz={() => handleNavigate('quiz')}
            onNavigate={handleNavigate}
          />
        )}

        {screen === 'chat' && roadmap && (
          <ChatScreen
            user={user}
            roadmap={roadmap}
            messages={messages}
            escalations={escalations}
            supportTickets={supportTickets}
            activeSupportTicketId={activeSupportTicketId}
            onSelectSupportTicket={setActiveSupportTicketId}
            onSendLocalEscalationToAdmin={handleSendLocalEscalationToAdmin}
            onSignIn={handleSignIn}
            openAdminTabSignal={openAdminTabSignal}
            prefillPrompt={prefillPrompt}
            onClearPrefill={() => setPrefillPrompt(null)}
            onSendMessage={handleSendMessage}
            onApplyProposal={handleApplyProposal}
            onDismissProposal={handleDismissProposal}
            onDismissEscalation={handleDismissEscalation}
            onToggleStep={(id) => void handleToggleStep(id)}
            isSending={isSendingChat}
            errorMessage={chatError}
            onClearError={() => setChatError(null)}
          />
        )}

        {screen === 'admin' && (
          <AdminInboxScreen user={user} isAdmin={isAdmin} />
        )}

        {screen === 'save' && (
          <SaveProgressScreen
            user={user}
            authReady={authReady}
            roadmap={roadmap}
            messageCount={messages.filter((m) => !m.isFailed).length}
            escalationCount={escalations.length}
            unsyncedCount={unsyncedCount}
            isSyncing={isSyncing}
            lastSyncedAt={lastSyncedAt}
            authError={authError}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onSyncNow={handleSyncNow}
            onResetAll={handleResetAll}
            onNavigate={handleNavigate}
          />
        )}
      </div>

      <footer className="border-t border-slate-200 bg-white mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500">
          <p>CodePath Guide — Free, structured coding roadmaps for beginners.</p>
          <p>No job or salary guarantees · Verified official resources only</p>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CodePathApp />
    </ErrorBoundary>
  );
}
