import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Send,
  UserCheck,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Inbox,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  ESCALATION_CATEGORY_LABELS,
  SUPPORT_TICKET_STATUS_LABELS,
  type SupportTicketStatus,
} from '../shared/catalog';
import {
  resolveSupportTicketByAdmin,
  sendAdminSupportReply,
  subscribeAllSupportTicketsForAdmin,
  subscribeSupportMessages,
  type CloudSupportMessage,
  type CloudSupportTicket,
} from '../lib/firebase';

interface AdminInboxScreenProps {
  user: User | null;
  isAdmin: boolean;
}

function statusBadgeClass(status: SupportTicketStatus): string {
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

export function AdminInboxScreen({ user, isAdmin }: AdminInboxScreenProps) {
  const [tickets, setTickets] = useState<CloudSupportTicket[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<CloudSupportMessage[]>([]);
  const [filter, setFilter] = useState<'all' | 'pending_admin' | 'admin_replied' | 'resolved'>('all');
  const [replyDraft, setReplyDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isResolving, setIsResolving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user || !isAdmin) {
      setLoadingTickets(false);
      return;
    }
    setError(null);
    setLoadingTickets(true);
    const unsub = subscribeAllSupportTicketsForAdmin(
      (list) => {
        setTickets(list);
        setLoadingTickets(false);
        setSelectedId((prev) =>
          prev && list.some((t) => t.id === prev) ? prev : list[0]?.id ?? null
        );
      },
      () => {
        setLoadingTickets(false);
        setError('Could not load Admin Support tickets. Verify your account has admin access.');
      }
    );
    return unsub;
  }, [user, isAdmin]);

  const activeTicket = tickets.find((t) => t.id === selectedId) ?? null;

  useEffect(() => {
    if (!user || !isAdmin || !activeTicket) {
      setMessages([]);
      return;
    }
    const unsub = subscribeSupportMessages(
      activeTicket.id,
      true,
      activeTicket.ownerId,
      (list) => setMessages(list),
      () => setError('Could not load messages for this support ticket.')
    );
    return unsub;
  }, [user, isAdmin, activeTicket?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  if (!user || !isAdmin) {
    return (
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <h1 className="font-display text-2xl font-semibold text-slate-900">Admin access required</h1>
          <p className="text-sm text-slate-600">
            This inbox is restricted strictly to verified CodePath Guide administrators.
          </p>
        </div>
      </main>
    );
  }

  const filtered = tickets.filter((t) => (filter === 'all' ? true : t.status === filter));
  const pendingCount = tickets.filter((t) => t.status === 'pending_admin').length;
  const hasAdminAlreadyReplied = messages.some((m) => m.senderRole === 'admin');
  const isClosed = activeTicket?.status === 'resolved' || activeTicket?.status === 'dismissed';

  const handleReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyDraft.trim() || isSending || isClosed) return;
    setIsSending(true);
    setError(null);
    const text = replyDraft.trim();
    setReplyDraft('');
    try {
      await sendAdminSupportReply(activeTicket, user, text, !hasAdminAlreadyReplied);
    } catch {
      setReplyDraft(text);
      setError('Could not send your admin reply. Please try again.');
    } finally {
      setIsSending(false);
    }
  };

  const handleResolve = async () => {
    if (!activeTicket || isResolving || isClosed) return;
    setIsResolving(true);
    setError(null);
    try {
      await resolveSupportTicketByAdmin(activeTicket);
    } catch {
      setError('Could not mark this ticket as resolved right now.');
    } finally {
      setIsResolving(false);
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="w-4 h-4" />
            <span>Verified admin inbox</span>
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900">
            Admin Support Queue
          </h1>
          <p className="text-sm text-slate-600">
            Answer learner questions redirected by the AI advisor. Your replies appear to the learner clearly labeled as <span className="font-semibold text-slate-900">Admin (Human)</span>.
          </p>
        </div>
        <div className="text-sm font-medium text-slate-700 tabular-nums">
          {pendingCount} waiting for reply
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left ticket queue */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 space-y-3">
            <div className="flex flex-wrap gap-1.5 text-xs">
              {(
                [
                  ['all', 'All'],
                  ['pending_admin', 'Waiting'],
                  ['admin_replied', 'Replied'],
                  ['resolved', 'Resolved'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={`px-2.5 py-1 rounded-md font-medium border cursor-pointer transition-colors ${
                    filter === id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[520px] overflow-y-auto divide-y divide-slate-100">
            {loadingTickets ? (
              <div className="p-6 text-sm text-slate-500 flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-sky-700" />
                <span>Loading tickets...</span>
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-6 text-sm text-slate-500 space-y-1">
                <div className="flex items-center gap-2 font-medium text-slate-700">
                  <Inbox className="w-4 h-4" />
                  <span>No tickets in this view</span>
                </div>
                <p className="text-xs">
                  Redirected questions from the AI advisor will appear here live.
                </p>
              </div>
            ) : (
              filtered.map((t) => {
                const isSelected = t.id === activeTicket?.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedId(t.id)}
                    className={`w-full text-left p-4 space-y-1.5 transition-colors cursor-pointer ${
                      isSelected ? 'bg-sky-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {t.ownerName}
                      </p>
                      <span
                        className={`shrink-0 text-[11px] font-semibold border rounded px-1.5 py-0.5 ${statusBadgeClass(t.status)}`}
                      >
                        {t.status === 'pending_admin'
                          ? 'Waiting'
                          : t.status === 'admin_replied'
                            ? 'Replied'
                            : t.status === 'resolved'
                              ? 'Resolved'
                              : 'Closed'}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-600 truncate">
                      {ESCALATION_CATEGORY_LABELS[t.category]}
                    </p>
                    <p className="text-xs text-slate-500 line-clamp-2">{t.lastMessagePreview}</p>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      {formatTime(t.updatedAtMs)}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right live reply panel */}
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl flex flex-col min-h-[540px] max-h-[calc(100vh-180px)]">
          {!activeTicket ? (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500">
              Select a redirected learner ticket on the left to review and reply.
            </div>
          ) : (
            <>
              <div className="px-5 sm:px-6 py-4 border-b border-slate-200 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-slate-900">
                      {activeTicket.ownerName}{' '}
                      <span className="text-sm font-normal text-slate-500">
                        ({activeTicket.ownerEmail})
                      </span>
                    </h2>
                    <p className="text-xs text-slate-600">
                      {ESCALATION_CATEGORY_LABELS[activeTicket.category]} · Escalation{' '}
                      <span className="font-mono">{activeTicket.escalationId}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-semibold border rounded-md px-2 py-0.5 ${statusBadgeClass(activeTicket.status)}`}
                    >
                      {SUPPORT_TICKET_STATUS_LABELS[activeTicket.status]}
                    </span>
                    {!isClosed && (
                      <button
                        type="button"
                        disabled={isResolving}
                        onClick={() => void handleResolve()}
                        className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-md cursor-pointer disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isResolving ? 'Resolving...' : 'Mark resolved'}</span>
                      </button>
                    )}
                  </div>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-700 space-y-1">
                  <p>
                    <span className="font-semibold text-slate-900">Why AI redirected:</span>{' '}
                    {activeTicket.reason}
                  </p>
                  <p>
                    <span className="font-semibold text-slate-900">Context:</span>{' '}
                    {activeTicket.context}
                  </p>
                  <p>
                    <span className="font-semibold text-slate-900">Needed from admin:</span>{' '}
                    {activeTicket.requiredIntervention}
                  </p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-4">
                {messages.map((msg) => {
                  if (msg.senderRole === 'system') {
                    return (
                      <div
                        key={msg.id}
                        className="bg-amber-50/70 border border-amber-200 rounded-lg px-4 py-2.5 text-xs text-amber-900"
                      >
                        <span className="font-semibold">{msg.senderLabel}:</span> {msg.content}
                      </div>
                    );
                  }
                  const isAdminMsg = msg.senderRole === 'admin';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isAdminMsg ? 'items-end' : 'items-start'} gap-1`}
                    >
                      <div
                        className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed space-y-1 ${
                          isAdminMsg
                            ? 'bg-emerald-700 text-white'
                            : 'bg-slate-100 border border-slate-200 text-slate-900'
                        }`}
                      >
                        <div
                          className={`flex items-center gap-1.5 text-[11px] font-semibold ${
                            isAdminMsg ? 'text-emerald-100' : 'text-slate-600'
                          }`}
                        >
                          {isAdminMsg && <UserCheck className="w-3.5 h-3.5" />}
                          <span>{isAdminMsg ? `${msg.senderLabel} · Sent to learner` : msg.senderLabel}</span>
                        </div>
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 tabular-nums">
                        <Clock className="w-3 h-3" />
                        {formatTime(msg.createdAtMs)}
                      </span>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              <form
                onSubmit={handleReply}
                className="p-4 sm:p-5 border-t border-slate-200 bg-slate-50/70 rounded-b-xl space-y-2"
              >
                {isClosed ? (
                  <p className="text-xs text-slate-600">
                    This ticket is {SUPPORT_TICKET_STATUS_LABELS[activeTicket.status].toLowerCase()}.
                  </p>
                ) : (
                  <>
                    <div className="flex items-end gap-3">
                      <label htmlFor="admin-reply-input" className="sr-only">
                        Reply as admin
                      </label>
                      <textarea
                        id="admin-reply-input"
                        rows={2}
                        maxLength={2000}
                        value={replyDraft}
                        onChange={(e) => setReplyDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            void handleReply(e);
                          }
                        }}
                        placeholder="Write your human admin answer..."
                        className="flex-1 resize-none rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={isSending || replyDraft.trim().length === 0}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 h-[44px] text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        <Send className="w-4 h-4" />
                        <span>Reply as Admin</span>
                      </button>
                    </div>
                    <p className="text-xs text-slate-500">
                      On your first reply, the learner automatically sees an AI advisor notice confirming the message is from the human Admin.
                    </p>
                  </>
                )}
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
