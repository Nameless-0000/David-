import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Send,
  ShieldCheck,
  UserCheck,
  Clock,
  AlertCircle,
  ArrowLeft,
  Loader2,
  LogIn,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  ESCALATION_CATEGORY_LABELS,
  SUPPORT_TICKET_STATUS_LABELS,
  type SupportTicketStatus,
} from '../shared/catalog';
import {
  dismissSupportTicketByLearner,
  markAdminReplyReadByLearner,
  sendLearnerSupportMessage,
  subscribeSupportMessages,
  type CloudSupportMessage,
  type CloudSupportTicket,
} from '../lib/firebase';
import type { EscalationRecordItem } from '../lib/types';

interface AdminSupportBarProps {
  user: User | null;
  tickets: CloudSupportTicket[];
  selectedTicketId: string | null;
  onSelectTicket: (ticketId: string) => void;
  pendingLocalEscalation: EscalationRecordItem | null;
  onSendLocalEscalationToAdmin: (escalation: EscalationRecordItem) => Promise<void>;
  onSignIn: () => Promise<void>;
  onBackToAdvisor: () => void;
}

function getTicketStatusClass(status: SupportTicketStatus): string {
  switch (status) {
    case 'pending_admin':
      return 'bg-amber-50 text-amber-900 border-amber-200';
    case 'admin_replied':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'resolved':
      return 'bg-slate-100 text-slate-700 border-slate-200';
    case 'dismissed':
      return 'bg-slate-100 text-slate-500 border-slate-200';
  }
}

function formatTime(ms: number): string {
  try {
    return new Date(ms).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function AdminSupportBar({
  user,
  tickets,
  selectedTicketId,
  onSelectTicket,
  pendingLocalEscalation,
  onSendLocalEscalationToAdmin,
  onSignIn,
  onBackToAdvisor,
}: AdminSupportBarProps) {
  const [messages, setMessages] = useState<CloudSupportMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isSubmittingHandoff, setIsSubmittingHandoff] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const activeTicket =
    tickets.find((t) => t.id === selectedTicketId) ?? tickets[0] ?? null;

  useEffect(() => {
    if (!user || !activeTicket) {
      setMessages([]);
      return;
    }
    setError(null);
    const unsub = subscribeSupportMessages(
      activeTicket.id,
      false,
      user.uid,
      (nextMessages) => {
        setMessages(nextMessages);
      },
      () => {
        setError('Could not load live replies from Admin Support right now.');
      }
    );
    return unsub;
  }, [user, activeTicket?.id]);

  useEffect(() => {
    if (activeTicket?.hasUnreadAdminReply) {
      void markAdminReplyReadByLearner(activeTicket.id).catch(() => {
        // Non-blocking read receipt
      });
    }
  }, [activeTicket?.id, activeTicket?.hasUnreadAdminReply]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const hasAdminReply = messages.some((m) => m.senderRole === 'admin');
  const isClosed =
    activeTicket?.status === 'resolved' || activeTicket?.status === 'dismissed';

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !activeTicket || !draft.trim() || isSending || isClosed) return;
    setIsSending(true);
    setError(null);
    const text = draft.trim();
    setDraft('');
    try {
      await sendLearnerSupportMessage(activeTicket.id, user, text);
    } catch {
      setDraft(text);
      setError('Could not send your message to the admin. Please try again.');
    } finally {
      setIsSending(false);
    }
  };

  const handleSendPendingEscalation = async () => {
    if (!pendingLocalEscalation || isSubmittingHandoff) return;
    setIsSubmittingHandoff(true);
    setError(null);
    try {
      await onSendLocalEscalationToAdmin(pendingLocalEscalation);
    } catch {
      setError('Could not redirect this escalation to Admin Support right now.');
    } finally {
      setIsSubmittingHandoff(false);
    }
  };

  const handleDismissTicket = async () => {
    if (!activeTicket || isClosed) return;
    setError(null);
    try {
      await dismissSupportTicketByLearner(activeTicket.id);
    } catch {
      setError('Could not close this Admin Support thread right now.');
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Handoff header bar */}
      <div className="px-5 sm:px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-slate-700">
          <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>
            <span className="font-semibold text-slate-900">Admin Support Chat</span> — human replies are clearly labeled{' '}
            <span className="font-semibold text-emerald-800">Admin</span>, never disguised as AI.
          </span>
        </div>
        <button
          type="button"
          onClick={onBackToAdvisor}
          className="inline-flex items-center gap-1 font-medium text-sky-700 hover:text-sky-800 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to AI advisor</span>
        </button>
      </div>

      {/* Not signed in yet */}
      {!user ? (
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-8">
          <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <ShieldCheck className="w-5 h-5 text-sky-700" />
              <span>Sign in to chat with the human admin</span>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              When the AI advisor cannot answer safely, it redirects your question to the human Admin Support inbox so the admin can answer you directly. Sign in with Google so the admin can reply back to this exact chat bar.
            </p>
            {pendingLocalEscalation && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900 space-y-1">
                <p className="font-semibold">
                  Flagged question ready to send ({ESCALATION_CATEGORY_LABELS[pendingLocalEscalation.category]})
                </p>
                <p className="text-amber-800">{pendingLocalEscalation.context}</p>
              </div>
            )}
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Continue with Google</span>
            </button>
            <p className="text-xs text-slate-500">
              No automatic email or push notification is sent to the admin until you submit the thread.
            </p>
          </div>
        </div>
      ) : !activeTicket ? (
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-8">
          <div className="max-w-lg mx-auto bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-3 text-sm text-slate-600">
            <p className="font-semibold text-slate-900">No active Admin Support threads yet</p>
            <p className="text-xs sm:text-sm leading-relaxed">
              Whenever the AI advisor encounters a question it cannot answer safely, it automatically redirects the request here so the human admin can review and answer you directly.
            </p>
            {pendingLocalEscalation && (
              <div className="bg-white border border-amber-200 rounded-lg p-4 space-y-3 text-xs">
                <p className="font-semibold text-amber-900">
                  Flagged escalation waiting to be sent to Admin:
                </p>
                <p className="text-slate-700">{pendingLocalEscalation.context}</p>
                <button
                  type="button"
                  disabled={isSubmittingHandoff}
                  onClick={() => void handleSendPendingEscalation()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {isSubmittingHandoff ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>Send redirected question to Admin</span>
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Ticket switcher when multiple redirected threads exist */}
          {tickets.length > 1 && (
            <div className="px-5 sm:px-6 py-2.5 border-b border-slate-100 flex items-center gap-2 overflow-x-auto bg-white">
              {tickets.map((t) => {
                const isSelected = t.id === activeTicket.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectTicket(t.id)}
                    className={`shrink-0 text-xs px-3 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-sky-50 border-sky-300 text-sky-900 font-semibold'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span>{ESCALATION_CATEGORY_LABELS[t.category]}</span>
                    {t.hasUnreadAdminReply && (
                      <span className="ml-1.5 inline-block w-2 h-2 rounded-full bg-emerald-600" />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Active ticket status summary */}
          <div className="px-5 sm:px-6 py-3 border-b border-slate-100 bg-white flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="space-y-0.5 min-w-0">
              <p className="font-semibold text-slate-900 truncate">
                {ESCALATION_CATEGORY_LABELS[activeTicket.category]}
              </p>
              <p className="text-slate-500 truncate">{activeTicket.reason}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`font-semibold border rounded-md px-2 py-0.5 ${getTicketStatusClass(activeTicket.status)}`}
              >
                {SUPPORT_TICKET_STATUS_LABELS[activeTicket.status]}
              </span>
              {!isClosed && (
                <button
                  type="button"
                  onClick={() => void handleDismissTicket()}
                  className="text-slate-500 hover:text-slate-800 underline cursor-pointer"
                >
                  Close
                </button>
              )}
            </div>
          </div>

          {/* Live AI-to-Admin message thread */}
          <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-4">
            {hasAdminReply && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-2.5 text-xs text-emerald-900 flex items-start gap-2">
                <UserCheck className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                <span>
                  <span className="font-semibold">AI Advisor Notice:</span> The human admin has replied to this question. Messages marked{' '}
                  <span className="font-semibold">Admin</span> below come directly from the admin, not the AI.
                </span>
              </div>
            )}

            {messages.length === 0 ? (
              <div className="text-sm text-slate-500 flex items-center gap-2 py-4">
                <Loader2 className="w-4 h-4 animate-spin text-sky-700" />
                <span>Loading Admin Support thread...</span>
              </div>
            ) : (
              messages.map((msg) => {
                if (msg.senderRole === 'system') {
                  return (
                    <div
                      key={msg.id}
                      className="bg-amber-50/70 border border-amber-200 rounded-lg px-4 py-3 text-xs text-amber-900 space-y-1"
                    >
                      <p className="font-semibold">{msg.senderLabel}</p>
                      <p className="leading-relaxed">{msg.content}</p>
                    </div>
                  );
                }

                const isAdminMsg = msg.senderRole === 'admin';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isAdminMsg ? 'items-start' : 'items-end'} gap-1`}
                  >
                    <div
                      className={`max-w-[88%] sm:max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed space-y-1.5 ${
                        isAdminMsg
                          ? 'bg-emerald-50 border border-emerald-300 text-slate-900'
                          : 'bg-sky-700 text-white'
                      }`}
                    >
                      <div
                        className={`flex items-center gap-1.5 text-[11px] font-semibold ${
                          isAdminMsg ? 'text-emerald-800' : 'text-sky-100'
                        }`}
                      >
                        {isAdminMsg && <UserCheck className="w-3.5 h-3.5" />}
                        <span>
                          {isAdminMsg ? `${msg.senderLabel} · Human reply` : 'You'}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 tabular-nums">
                      <Clock className="w-3 h-3" />
                      {formatTime(msg.createdAtMs)}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {error && (
            <div
              role="alert"
              className="mx-5 sm:mx-6 mb-3 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Dedicated Admin Support Chat Bar Composer */}
          <form
            onSubmit={handleSend}
            className="p-4 sm:p-5 border-t border-slate-200 bg-slate-50/70 rounded-b-xl space-y-2"
          >
            {isClosed ? (
              <p className="text-xs text-slate-600">
                This Admin Support thread is <span className="font-semibold">{SUPPORT_TICKET_STATUS_LABELS[activeTicket.status].toLowerCase()}</span>. Return to the AI advisor if you have a new question.
              </p>
            ) : (
              <>
                <div className="flex items-end gap-3">
                  <label htmlFor="admin-support-input" className="sr-only">
                    Message the human admin
                  </label>
                  <textarea
                    id="admin-support-input"
                    rows={2}
                    maxLength={2000}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSend(e);
                      }
                    }}
                    placeholder="Add details or a follow-up question for the human admin..."
                    className="flex-1 resize-none rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isSending || draft.trim().length === 0}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 h-[44px] text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline">Send to admin</span>
                  </button>
                </div>
                <p className="text-xs text-slate-500">
                  Sent directly to the human Admin Support inbox. No automatic email notification is sent; check back here for replies labeled <span className="font-medium text-slate-700">Admin</span>.
                </p>
              </>
            )}
          </form>
        </>
      )}
    </div>
  );
}
