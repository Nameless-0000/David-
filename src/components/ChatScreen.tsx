import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Send,
  ArrowRight,
  ExternalLink,
  HeartHandshake,
  HelpCircle,
  ShieldAlert,
  Compass,
  Check,
  Loader2,
  AlertCircle,
  RotateCcw,
  AlertTriangle,
  Flag,
  Clock,
  ClipboardList,
  MessageSquare,
  UserCheck,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  APPROVED_ROADMAPS,
  ESCALATION_CATEGORY_LABELS,
  ESCALATION_STATUS_LABELS,
  MENTOR_COMMUNITIES,
  WEEKLY_HOURS_MAP,
  findResourceByTitleAndPath,
  type EscalationStatus,
  type ProposedRoadmapAction,
  type ResponseType,
} from '../shared/catalog';
import type { CloudSupportTicket } from '../lib/firebase';
import type { ActiveRoadmapState, ChatMessageItem, EscalationRecordItem } from '../lib/types';
import { AdminSupportBar } from './AdminSupportBar';

interface ChatScreenProps {
  user: User | null;
  roadmap: ActiveRoadmapState;
  messages: ChatMessageItem[];
  escalations: EscalationRecordItem[];
  supportTickets: CloudSupportTicket[];
  activeSupportTicketId: string | null;
  onSelectSupportTicket: (ticketId: string) => void;
  onSendLocalEscalationToAdmin: (escalation: EscalationRecordItem) => Promise<void>;
  onSignIn: () => Promise<void>;
  openAdminTabSignal: number;
  prefillPrompt: string | null;
  onClearPrefill: () => void;
  onSendMessage: (text: string, retryMessageId?: string) => Promise<void>;
  onApplyProposal: (messageId: string, action: ProposedRoadmapAction) => Promise<void>;
  onDismissProposal: (messageId: string) => Promise<void>;
  onDismissEscalation: (escalationId: string) => Promise<void>;
  onToggleStep: (stepId: string) => void;
  isSending: boolean;
  errorMessage: string | null;
  onClearError: () => void;
}

const WEB_STARTER_PROMPTS = [
  'Why did you pick this starting step for me?',
  'How should I pace this web roadmap each week?',
  'I feel stuck and tempted to switch to Python instead.',
  'Can you debug my code snippet?',
];

const MOBILE_STARTER_PROMPTS = [
  'Should I learn for iOS, Android, or both?',
  'Why did you pick this starting step for me?',
  'I feel stuck and tempted to switch to Python instead.',
  'Can you debug my code snippet?',
];

function getResponseMeta(type: ResponseType): { label: string; icon: typeof HelpCircle } | null {
  switch (type) {
    case 'clarify':
      return { label: 'Clarifying question', icon: HelpCircle };
    case 'encourage':
      return { label: 'Encouragement to stay steady', icon: Compass };
    case 'out_of_scope':
      return { label: 'Outside roadmap scope', icon: ShieldAlert };
    case 'proposal':
      return { label: 'Suggested roadmap change', icon: ArrowRight };
    case 'flagged_for_human':
      return { label: 'Flagged for human intervention', icon: Flag };
    default:
      return null;
  }
}

function getEscalationStatusClass(status: EscalationStatus): string {
  switch (status) {
    case 'pending_human_review':
      return 'bg-amber-50 text-amber-900 border-amber-200';
    case 'resolved':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'dismissed':
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

function formatActivityTimestamp(ms: number): string {
  try {
    return new Date(ms).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Unknown time';
  }
}

export function ChatScreen({
  user,
  roadmap,
  messages,
  escalations,
  supportTickets,
  activeSupportTicketId,
  onSelectSupportTicket,
  onSendLocalEscalationToAdmin,
  onSignIn,
  openAdminTabSignal,
  prefillPrompt,
  onClearPrefill,
  onSendMessage,
  onApplyProposal,
  onDismissProposal,
  onDismissEscalation,
  onToggleStep,
  isSending,
  errorMessage,
  onClearError,
}: ChatScreenProps) {
  const [draft, setDraft] = useState('');
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [dismissingEscId, setDismissingEscId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'conversation' | 'activity' | 'admin'>('conversation');
  const [activityFilter, setActivityFilter] = useState<'all' | 'escalations' | 'proposals'>('all');
  const [focusedEscalationId, setFocusedEscalationId] = useState<string | null>(null);
  const sendingRef = useRef(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const prevAdminSignalRef = useRef(openAdminTabSignal);

  const activePath = APPROVED_ROADMAPS[roadmap.pathId];
  const completedSet = new Set(roadmap.completedStepIds);
  const escalationsById = new Map(escalations.map((e) => [e.id, e]));
  const ticketsByEscalationId = new Map(supportTickets.map((t) => [t.escalationId, t]));
  const proposalMessages = messages.filter((m) => m.proposedAction);
  const pendingEscalationCount = escalations.filter(
    (e) => e.status === 'pending_human_review'
  ).length;
  const unreadAdminCount = supportTickets.filter((t) => t.hasUnreadAdminReply).length;
  const openTicketCount = supportTickets.filter(
    (t) => t.status === 'pending_admin' || t.status === 'admin_replied'
  ).length;
  const totalActivityCount = escalations.length + proposalMessages.length;
  const currentStep =
    activePath.steps.find(
      (s, idx) => idx >= roadmap.startStepIndex && !completedSet.has(s.id)
    ) ??
    activePath.steps.find((s) => !completedSet.has(s.id)) ??
    activePath.steps[activePath.steps.length - 1];

  const latestAssistantMsg = [...messages].reverse().find((m) => m.role === 'assistant');
  const showRedirectBanner =
    activeTab === 'conversation' &&
    (unreadAdminCount > 0 || latestAssistantMsg?.responseType === 'flagged_for_human');

  const pendingLocalEscalation =
    (focusedEscalationId
      ? escalations.find(
          (e) => e.id === focusedEscalationId && !ticketsByEscalationId.has(e.id)
        )
      : undefined) ??
    escalations.find(
      (e) => e.status === 'pending_human_review' && !ticketsByEscalationId.has(e.id)
    ) ??
    null;

  const openAdminForEscalation = (escalationId?: string) => {
    if (escalationId) {
      const existingTicket = ticketsByEscalationId.get(escalationId);
      if (existingTicket) {
        onSelectSupportTicket(existingTicket.id);
      } else {
        setFocusedEscalationId(escalationId);
      }
    }
    setActiveTab('admin');
  };

  useEffect(() => {
    if (openAdminTabSignal !== prevAdminSignalRef.current) {
      prevAdminSignalRef.current = openAdminTabSignal;
      if (openAdminTabSignal > 0) {
        setActiveTab('admin');
      }
    }
  }, [openAdminTabSignal]);

  useEffect(() => {
    if (prefillPrompt) {
      setDraft(prefillPrompt);
      setActiveTab('conversation');
      onClearPrefill();
    }
  }, [prefillPrompt, onClearPrefill]);

  useEffect(() => {
    if (activeTab === 'conversation') {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, isSending, activeTab]);

  const sendSafe = async (text: string, retryMessageId?: string) => {
    if (sendingRef.current || isSending) return;
    sendingRef.current = true;
    try {
      await onSendMessage(text, retryMessageId);
    } finally {
      sendingRef.current = false;
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sendingRef.current || isSending) return;
    setDraft('');
    onClearError();
    await sendSafe(text);
  };

  const handleStarter = async (prompt: string) => {
    if (sendingRef.current || isSending) return;
    onClearError();
    await sendSafe(prompt);
  };

  const handleApply = async (messageId: string, action: ProposedRoadmapAction) => {
    setApplyingId(messageId);
    try {
      await onApplyProposal(messageId, action);
    } finally {
      setApplyingId(null);
    }
  };

  const handleDismissEsc = async (escalationId: string) => {
    setDismissingEscId(escalationId);
    try {
      await onDismissEscalation(escalationId);
    } finally {
      setDismissingEscId(null);
    }
  };

  const combinedActivity = [
    ...escalations.map((esc) => ({
      kind: 'escalation' as const,
      id: esc.id,
      timestamp: esc.createdAtMs,
      escalation: esc,
    })),
    ...proposalMessages.map((msg) => ({
      kind: 'proposal' as const,
      id: msg.id,
      timestamp: msg.createdAtMs,
      message: msg,
    })),
  ]
    .filter((entry) => {
      if (activityFilter === 'escalations') return entry.kind === 'escalation';
      if (activityFilter === 'proposals') return entry.kind === 'proposal';
      return true;
    })
    .sort((a, b) => b.timestamp - a.timestamp);

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Left context rail */}
        <aside className="lg:col-span-4 space-y-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div className="space-y-1">
            <p className="text-xs text-slate-500">Active roadmap</p>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              {activePath.title}
            </h2>
            <p className="text-xs text-slate-600">
              {WEEKLY_HOURS_MAP[roadmap.quizAnswers.weeklyTime].label} · Focus: {currentStep.title}
            </p>
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-2.5">
            <p className="text-xs font-semibold text-slate-700">Progress checklist</p>
            <ul className="space-y-2">
              {activePath.steps.map((step) => {
                const isDone = completedSet.has(step.id);
                const isCurrent = step.id === currentStep.id && !isDone;
                return (
                  <li key={step.id}>
                    <button
                      type="button"
                      onClick={() => onToggleStep(step.id)}
                      className="w-full text-left flex items-center gap-2.5 py-1 text-sm cursor-pointer group"
                    >
                      <span
                        className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          isDone
                            ? 'bg-emerald-700 border-emerald-700 text-white'
                            : isCurrent
                              ? 'border-sky-700 bg-sky-50'
                              : 'border-slate-300 bg-white group-hover:border-slate-400'
                        }`}
                      >
                        {isDone && <Check className="w-3 h-3" strokeWidth={2.5} />}
                      </span>
                      <span
                        className={`truncate ${
                          isDone
                            ? 'text-slate-500 line-through'
                            : isCurrent
                              ? 'font-semibold text-slate-900'
                              : 'text-slate-700'
                        }`}
                      >
                        {step.order}. {step.title}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500 space-y-1.5">
            <p className="font-semibold text-slate-700">What the advisor can help with</p>
            <p>
              Explaining why each step matters, keeping you steady when things feel tough, and adjusting between approved web and mobile paths.
            </p>
            <p>
              Code debugging, reviews, and job or salary promises are out of scope.
            </p>
          </div>
        </aside>

        {/* Chat conversation & activity log column */}
        <section
          aria-label="Roadmap advisor conversation"
          className="lg:col-span-8 bg-white border border-slate-200 rounded-xl flex flex-col min-h-[540px] max-h-[calc(100vh-140px)]"
        >
          <div className="px-5 sm:px-6 pt-4 pb-0 border-b border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="space-y-0.5">
                <h1 className="font-display text-xl font-semibold text-slate-900">
                  Chat with your roadmap advisor
                </h1>
                <p className="text-xs sm:text-sm text-slate-500">
                  Grounded in your quiz answers and approved free resources only
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                {unreadAdminCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('admin')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-300 rounded-lg px-2.5 py-1.5 cursor-pointer hover:bg-emerald-100 transition-colors"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                    <span>
                      Admin replied ({unreadAdminCount})
                    </span>
                  </button>
                )}
                {pendingEscalationCount > 0 && unreadAdminCount === 0 && (
                  <button
                    type="button"
                    onClick={() => openAdminForEscalation()}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 cursor-pointer hover:bg-amber-100 transition-colors"
                  >
                    <Flag className="w-3.5 h-3.5 text-amber-700" />
                    <span>
                      {pendingEscalationCount} redirected to Admin
                    </span>
                  </button>
                )}
              </div>
            </div>

            <div role="tablist" aria-label="Advisor view" className="flex items-center gap-5 text-sm overflow-x-auto">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'conversation'}
                onClick={() => setActiveTab('conversation')}
                className={`inline-flex items-center gap-1.5 pb-2.5 border-b-2 font-medium transition-colors cursor-pointer shrink-0 ${
                  activeTab === 'conversation'
                    ? 'border-sky-700 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                <MessageSquare className="w-4 h-4" />
                <span>Conversation</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'admin'}
                onClick={() => setActiveTab('admin')}
                className={`inline-flex items-center gap-1.5 pb-2.5 border-b-2 font-medium transition-colors cursor-pointer shrink-0 ${
                  activeTab === 'admin'
                    ? 'border-emerald-700 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                <UserCheck
                  className={`w-4 h-4 ${unreadAdminCount > 0 ? 'text-emerald-700' : ''}`}
                />
                <span className="tabular-nums">
                  Admin chat{openTicketCount > 0 ? ` (${openTicketCount})` : ''}
                </span>
                {unreadAdminCount > 0 && (
                  <span
                    aria-label={`${unreadAdminCount} unread admin reply`}
                    className="inline-block w-2 h-2 rounded-full bg-emerald-600"
                  />
                )}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'activity'}
                onClick={() => setActiveTab('activity')}
                className={`inline-flex items-center gap-1.5 pb-2.5 border-b-2 font-medium transition-colors cursor-pointer shrink-0 ${
                  activeTab === 'activity'
                    ? 'border-sky-700 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                <ClipboardList className="w-4 h-4" />
                <span className="tabular-nums">Activity log ({totalActivityCount})</span>
              </button>
            </div>
          </div>

          {activeTab === 'admin' ? (
            <AdminSupportBar
              user={user}
              tickets={supportTickets}
              selectedTicketId={activeSupportTicketId}
              onSelectTicket={onSelectSupportTicket}
              pendingLocalEscalation={pendingLocalEscalation}
              onSendLocalEscalationToAdmin={onSendLocalEscalationToAdmin}
              onSignIn={onSignIn}
              onBackToAdvisor={() => setActiveTab('conversation')}
            />
          ) : activeTab === 'activity' ? (
            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-0.5">
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    Recorded AI actions
                  </h2>
                  <p className="text-xs text-slate-500">
                    Shows only actions actually invoked by the advisor or safety guards.
                  </p>
                </div>
                {escalations.length > 0 && proposalMessages.length > 0 && (
                  <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                    {(
                      [
                        ['all', 'All'],
                        ['escalations', 'Escalations'],
                        ['proposals', 'Switches'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setActivityFilter(id)}
                        className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                          activityFilter === id
                            ? 'bg-white text-slate-900 border border-slate-200'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {combinedActivity.length === 0 ? (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-sm text-slate-600 space-y-1.5">
                  <p className="font-semibold text-slate-800">No advisor actions recorded yet</p>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    When the advisor proposes a roadmap switch or flags a request for human intervention, the traceable record appears here with its reason, context, status, and timestamp.
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {combinedActivity.map((entry) => {
                    if (entry.kind === 'escalation') {
                      const esc = entry.escalation;
                      return (
                        <li
                          key={esc.id}
                          className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Flag className="w-4 h-4 text-amber-700 shrink-0" />
                              <div>
                                <p className="text-sm font-semibold text-slate-900">
                                  Action: Flagged for human intervention
                                </p>
                                <p className="text-xs text-slate-500">
                                  {ESCALATION_CATEGORY_LABELS[esc.category]} ·{' '}
                                  {esc.triggeredBy === 'server_guard'
                                    ? 'Mandatory safety guard'
                                    : 'Advisor action (flag_for_human)'}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`text-xs font-semibold border rounded-md px-2 py-0.5 ${getEscalationStatusClass(esc.status)}`}
                            >
                              {ESCALATION_STATUS_LABELS[esc.status]}
                            </span>
                          </div>

                          <dl className="grid gap-2 text-xs sm:text-sm border-t border-slate-100 pt-3">
                            <div>
                              <dt className="font-semibold text-slate-700">Reason</dt>
                              <dd className="text-slate-600 leading-relaxed">{esc.reason}</dd>
                            </div>
                            <div>
                              <dt className="font-semibold text-slate-700">Context</dt>
                              <dd className="text-slate-600 leading-relaxed">{esc.context}</dd>
                            </div>
                            <div>
                              <dt className="font-semibold text-slate-700">Required Intervention</dt>
                              <dd className="text-slate-600 leading-relaxed">
                                {esc.requiredIntervention}
                              </dd>
                            </div>
                          </dl>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
                            <div className="flex flex-wrap items-center gap-3">
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <Clock className="w-3.5 h-3.5" />
                                {formatActivityTimestamp(esc.createdAtMs)}
                              </span>
                              <span className="font-mono text-[11px] text-slate-400">
                                ID: {esc.id}
                              </span>
                              <span>
                                {esc.notificationSent
                                  ? 'Notification delivered'
                                  : 'No human automatically notified'}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openAdminForEscalation(esc.id)}
                                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-md transition-colors cursor-pointer"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Open Admin chat</span>
                              </button>
                              {esc.status === 'pending_human_review' && (
                                <button
                                  type="button"
                                  disabled={dismissingEscId === esc.id}
                                  onClick={() => void handleDismissEsc(esc.id)}
                                  className="px-3 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer disabled:opacity-60"
                                >
                                  {dismissingEscId === esc.id ? 'Dismissing...' : 'Dismiss flag'}
                                </button>
                              )}
                            </div>
                          </div>
                        </li>
                      );
                    }

                    const msg = entry.message;
                    const action = msg.proposedAction!;
                    const target = APPROVED_ROADMAPS[action.targetPathId];
                    const statusLabel =
                      msg.actionStatus === 'applied'
                        ? 'Applied'
                        : msg.actionStatus === 'dismissed'
                          ? 'Dismissed'
                          : 'Pending confirmation';
                    return (
                      <li
                        key={msg.id}
                        className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <ArrowRight className="w-4 h-4 text-sky-700 shrink-0" />
                            <p className="text-sm font-semibold text-slate-900">
                              Action: Suggested roadmap change
                            </p>
                          </div>
                          <span className="text-xs font-semibold border border-slate-200 bg-slate-50 text-slate-700 rounded-md px-2 py-0.5">
                            {statusLabel}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-700">
                          Target: <span className="font-medium">{target.title}</span> starting at{' '}
                          {target.steps[action.targetStartStepIndex]?.title}
                        </p>
                        <p className="text-xs text-slate-600 leading-relaxed">{action.reason}</p>
                        <div className="flex items-center gap-3 pt-1 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3.5 h-3.5" />
                            {formatActivityTimestamp(msg.createdAtMs)}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : (
            <>
              {/* Scrollable message list */}
              <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-6 space-y-6">
            {messages.length === 0 ? (
              <div className="space-y-6 py-4">
                <div className="space-y-2 max-w-lg">
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    Ask anything about your learning path
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Unsure why {currentStep.title} comes right now, wondering about switching goals, or feeling stuck? Pick a starter question below or write your own.
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5">
                  {(activePath.category === 'Web'
                    ? WEB_STARTER_PROMPTS
                    : MOBILE_STARTER_PROMPTS
                  ).map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={isSending}
                      onClick={() => handleStarter(prompt)}
                      className="text-left p-3.5 rounded-lg border border-slate-200 hover:border-sky-700 hover:bg-sky-50/50 text-sm text-slate-700 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                const meta = !isUser ? getResponseMeta(msg.responseType) : null;
                const MetaIcon = meta?.icon;
                const preferredPath = msg.proposedAction?.targetPathId ?? roadmap.pathId;
                const verifiedLinks = (msg.verifiedResourceTitles ?? [])
                  .map((title) => findResourceByTitleAndPath(title, preferredPath))
                  .filter((r): r is NonNullable<typeof r> => r !== null);

                const willClearProgress =
                  Boolean(msg.proposedAction) &&
                  msg.proposedAction!.targetPathId !== roadmap.pathId &&
                  roadmap.completedStepIds.length > 0;

                const isSwiftProposal = msg.proposedAction?.targetPathId === 'mobile-swift';

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} gap-1.5`}
                  >
                    <div
                      className={`max-w-[88%] sm:max-w-[82%] space-y-3 ${
                        isUser
                          ? msg.isFailed
                            ? 'bg-rose-50 border border-rose-200 text-rose-900 rounded-xl px-4 py-3 text-sm leading-relaxed'
                            : 'bg-sky-700 text-white rounded-xl px-4 py-3 text-sm leading-relaxed'
                          : 'bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-5 py-4 text-sm leading-relaxed'
                      }`}
                    >
                      {meta && MetaIcon && (
                        <div
                          className={`flex items-center gap-1.5 text-xs font-semibold ${
                            msg.responseType === 'flagged_for_human'
                              ? 'text-amber-800'
                              : 'text-slate-600'
                          }`}
                        >
                          <MetaIcon
                            className={`w-3.5 h-3.5 ${
                              msg.responseType === 'flagged_for_human'
                                ? 'text-amber-700'
                                : 'text-sky-700'
                            }`}
                          />
                          <span>{meta.label}</span>
                        </div>
                      )}

                      <p className="whitespace-pre-wrap">{msg.content}</p>

                      {msg.safetyNotice && (
                        <p className="text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-3 py-2">
                          {msg.safetyNotice}
                        </p>
                      )}

                      {/* Verified Resource Links */}
                      {verifiedLinks.length > 0 && (
                        <div className="pt-2 border-t border-slate-200 space-y-1.5">
                          <p className="text-xs font-semibold text-slate-600">
                            Verified free resources
                          </p>
                          <div className="space-y-1">
                            {verifiedLinks.map((res) => (
                              <a
                                key={res.id}
                                href={res.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center justify-between gap-2 text-xs sm:text-sm font-medium text-sky-700 hover:text-sky-800 underline underline-offset-2"
                              >
                                <span>
                                  {res.title} ({res.provider})
                                </span>
                                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Proposed Roadmap Change Card */}
                      {msg.proposedAction && (
                        <div className="mt-2 bg-white border border-sky-200 rounded-lg p-4 space-y-3">
                          <div className="space-y-1">
                            <p className="text-xs font-semibold text-sky-700">
                              Proposed update
                            </p>
                            <p className="text-sm font-semibold text-slate-900">
                              {APPROVED_ROADMAPS[msg.proposedAction.targetPathId].title}
                              <span className="font-normal text-slate-600">
                                {' '}
                                · starting at{' '}
                                {
                                  APPROVED_ROADMAPS[msg.proposedAction.targetPathId].steps[
                                    msg.proposedAction.targetStartStepIndex
                                  ]?.title
                                }
                              </span>
                            </p>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              {msg.proposedAction.reason}
                            </p>
                          </div>

                          {msg.actionStatus === 'pending' && (willClearProgress || isSwiftProposal) && (
                            <div className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-700" />
                              <div className="space-y-1">
                                {willClearProgress && (
                                  <p>
                                    Switching paths starts a fresh checklist ({roadmap.completedStepIds.length}{' '}
                                    checked {roadmap.completedStepIds.length === 1 ? 'step' : 'steps'} on your current path will be cleared).
                                  </p>
                                )}
                                {isSwiftProposal && (
                                  <p>
                                    Note: Building native iPhone apps with Swift requires Xcode on a Mac.
                                  </p>
                                )}
                              </div>
                            </div>
                          )}

                          {msg.actionStatus === 'pending' && (
                            <div className="flex flex-wrap items-center gap-2.5">
                              <button
                                type="button"
                                disabled={applyingId === msg.id}
                                onClick={() => handleApply(msg.id, msg.proposedAction!)}
                                className="px-4 py-2 text-xs font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                              >
                                {applyingId === msg.id ? 'Updating...' : 'Apply roadmap change'}
                              </button>
                              <button
                                type="button"
                                disabled={applyingId === msg.id}
                                onClick={() => onDismissProposal(msg.id)}
                                className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                              >
                                Keep current path
                              </button>
                            </div>
                          )}

                          {msg.actionStatus === 'applied' && (
                            <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
                              <Check className="w-3.5 h-3.5" />
                              <span>Applied to your roadmap</span>
                            </p>
                          )}

                          {msg.actionStatus === 'dismissed' && (
                            <p className="text-xs text-slate-500">
                              Kept your previous roadmap
                            </p>
                          )}
                        </div>
                      )}

                      {/* Escalation (flag_for_human) Card */}
                      {msg.responseType === 'flagged_for_human' && (() => {
                        const esc = msg.escalationId
                          ? escalationsById.get(msg.escalationId)
                          : undefined;
                        if (!esc) return null;
                        return (
                          <div className="mt-2 bg-white border border-amber-200 rounded-lg p-4 space-y-2.5 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-amber-900">
                                Action: Flagged for human intervention
                              </span>
                              <span
                                className={`font-semibold border rounded-md px-2 py-0.5 ${getEscalationStatusClass(esc.status)}`}
                              >
                                {ESCALATION_STATUS_LABELS[esc.status]}
                              </span>
                            </div>
                            <div className="space-y-1.5 text-slate-700">
                              <p>
                                <span className="font-semibold text-slate-900">Reason:</span>{' '}
                                {esc.reason}
                              </p>
                              <p>
                                <span className="font-semibold text-slate-900">Context:</span>{' '}
                                {esc.context}
                              </p>
                              <p>
                                <span className="font-semibold text-slate-900">
                                  Required Intervention:
                                </span>{' '}
                                {esc.requiredIntervention}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-100 text-[11px] text-slate-500">
                              <span className="tabular-nums">
                                {formatActivityTimestamp(esc.createdAtMs)} · Record {esc.id} ·{' '}
                                {esc.notificationSent
                                  ? 'Human notified'
                                  : 'No human automatically notified'}
                              </span>
                              <div className="flex flex-wrap items-center gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => openAdminForEscalation(esc.id)}
                                  className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:text-emerald-900 underline cursor-pointer"
                                >
                                  <UserCheck className="w-3.5 h-3.5" />
                                  <span>Open Admin Support chat bar</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setActiveTab('activity')}
                                  className="font-semibold text-sky-700 hover:text-sky-800 underline cursor-pointer"
                                >
                                  View activity log
                                </button>
                                {esc.status === 'pending_human_review' && (
                                  <button
                                    type="button"
                                    disabled={dismissingEscId === esc.id}
                                    onClick={() => void handleDismissEsc(esc.id)}
                                    className="font-medium text-slate-600 hover:text-slate-900 cursor-pointer disabled:opacity-50"
                                  >
                                    {dismissingEscId === esc.id ? 'Dismissing...' : 'Dismiss'}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Human Mentor & Community Referral */}
                      {msg.showMentorReferral && (
                        <div className="mt-2 bg-white border border-slate-200 rounded-lg p-4 space-y-2.5">
                          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                            <HeartHandshake className="w-4 h-4 text-sky-700" />
                            <span>Talk to a real person or friendly community</span>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            Being stuck is part of learning to code—sometimes a short conversation with a human mentor clears things up fast.
                          </p>
                          <ul className="space-y-1.5">
                            {MENTOR_COMMUNITIES.map((community) => (
                              <li key={community.name}>
                                <a
                                  href={community.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center justify-between gap-2 text-xs font-medium text-sky-700 hover:text-sky-800"
                                >
                                  <span>{community.name}</span>
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                </a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {msg.isFailed && (
                      <button
                        type="button"
                        disabled={isSending}
                        onClick={() => void sendSafe(msg.content, msg.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 hover:text-rose-800 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Not sent — retry message</span>
                      </button>
                    )}
                  </div>
                );
              })
            )}

            {isSending && (
              <div className="flex justify-start">
                <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-600 flex items-center gap-2.5">
                  <Loader2 className="w-4 h-4 animate-spin text-sky-700" />
                  <span>Thinking through your roadmap...</span>
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Error banner */}
          {errorMessage && (
            <div
              role="alert"
              className="mx-5 sm:mx-6 mb-3 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={onClearError}
                className="text-xs font-semibold underline shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Redirect banner to Admin Support chat bar */}
          {showRedirectBanner && (
            <div
              className={`mx-5 sm:mx-6 mb-3 px-4 py-3 rounded-lg border flex flex-wrap items-center justify-between gap-3 text-xs ${
                unreadAdminCount > 0
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <div className="flex items-start gap-2 min-w-0">
                <UserCheck
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    unreadAdminCount > 0 ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                />
                <span>
                  {unreadAdminCount > 0 ? (
                    <>
                      <span className="font-semibold">AI Advisor Notice:</span> The human{' '}
                      <span className="font-semibold">Admin</span> replied to your redirected question. Open the Admin chat bar to read it—human replies are clearly labeled Admin.
                    </>
                  ) : (
                    <>
                      The AI advisor cannot answer this safely and redirected it to the{' '}
                      <span className="font-semibold">Admin Support chat bar</span>. When the admin responds, you will see clearly that it is the human Admin replying.
                    </>
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => openAdminForEscalation(latestAssistantMsg?.escalationId)}
                className={`shrink-0 px-3 py-1.5 font-semibold rounded-md text-white cursor-pointer transition-colors ${
                  unreadAdminCount > 0
                    ? 'bg-emerald-700 hover:bg-emerald-800'
                    : 'bg-amber-700 hover:bg-amber-800'
                }`}
              >
                {unreadAdminCount > 0 ? 'Read Admin reply' : 'Open Admin chat bar'}
              </button>
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-4 sm:p-5 border-t border-slate-200 bg-slate-50/60 rounded-b-xl space-y-2"
          >
            <div className="flex items-end gap-3">
              <label htmlFor="advisor-input" className="sr-only">
                Message your roadmap advisor
              </label>
              <textarea
                id="advisor-input"
                rows={2}
                maxLength={2000}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSubmit(e);
                  }
                }}
                placeholder="Ask why a step matters, what to do if stuck, or how to adjust your goal..."
                className="flex-1 resize-none rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-700 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isSending || draft.trim().length === 0}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 h-[44px] text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Messages are processed by the AI advisor. Please don&apos;t share passwords, phone numbers, emails, or personal details.
            </p>
          </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
