import { useState } from 'react';
import {
  CheckCircle2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { APPROVED_ROADMAPS } from '../shared/catalog';
import type { ActiveRoadmapState, AppScreen } from '../lib/types';

interface SaveProgressScreenProps {
  user: User | null;
  authReady: boolean;
  roadmap: ActiveRoadmapState | null;
  messageCount: number;
  escalationCount: number;
  unsyncedCount: number;
  isSyncing: boolean;
  lastSyncedAt: number | null;
  authError: string | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onResetAll: () => Promise<void>;
  onNavigate: (screen: AppScreen) => void;
}

export function SaveProgressScreen({
  user,
  authReady,
  roadmap,
  messageCount,
  escalationCount,
  unsyncedCount,
  isSyncing,
  lastSyncedAt,
  authError,
  onSignIn,
  onSignOut,
  onSyncNow,
  onResetAll,
  onNavigate,
}: SaveProgressScreenProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const activePath = roadmap ? APPROVED_ROADMAPS[roadmap.pathId] : null;
  const completedCount =
    roadmap && activePath
      ? activePath.steps.filter((s) => roadmap.completedStepIds.includes(s.id)).length
      : 0;

  return (
    <main className="max-w-2xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8">
      <div className="space-y-2.5">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900">
          {user ? 'Your saved account' : 'Save your progress'}
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          {user
            ? 'Your roadmap, completed steps, and advisor conversation are connected to your account.'
            : 'No account is needed to take the quiz or use your roadmap. Sign in only when you want to back up your progress across devices.'}
        </p>
      </div>

      {/* Summary of what gets saved */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-slate-900">
          Current workspace snapshot
        </h2>
        {roadmap && activePath ? (
          <dl className="grid sm:grid-cols-3 gap-4 text-sm pt-2 border-t border-slate-100">
            <div>
              <dt className="text-xs text-slate-500">Assigned path</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">{activePath.shortTitle}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Checklist progress</dt>
              <dd className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                {completedCount} of {activePath.steps.length} done
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Advisor messages</dt>
              <dd className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                {messageCount} saved{escalationCount > 0 ? ` · ${escalationCount} flagged` : ''}
              </dd>
            </div>
          </dl>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-slate-100">
            <p className="text-sm text-slate-600">
              You have not taken the 6-question quiz yet.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('quiz')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-700 hover:text-sky-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Start quiz</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>

      {authError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{authError}</span>
        </div>
      )}

      {!authReady ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-600">
          Checking sign-in status...
        </div>
      ) : !user ? (
        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-3 text-sm text-slate-600 leading-relaxed">
            <ShieldCheck className="w-5 h-5 text-sky-700 mt-0.5 shrink-0" />
            <p>
              We only use your email address and display name from Google Sign-In to identify your account and save your roadmap, checklist, and chat notes. CodePath Guide never asks for passwords, phone numbers, addresses, or payment details.
            </p>
          </div>

          <button
            type="button"
            disabled={isSyncing}
            onClick={() => void onSignIn()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-6 py-3 text-sm sm:text-base font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            <span>{isSyncing ? 'Signing in...' : 'Continue with Google'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <p className="text-xs text-slate-500">
            Progress you already created in this browser will be synced to your account right after you sign in.
          </p>
        </section>
      ) : (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                <span>Signed in</span>
              </div>
              <p className="font-display text-xl font-semibold text-slate-900">
                {user.displayName || 'Learner'}
              </p>
              <p className="text-sm text-slate-600">{user.email}</p>
              {lastSyncedAt && (
                <p className="text-xs text-slate-500 pt-1 tabular-nums">
                  Last synced at {new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
              )}
              {unsyncedCount > 0 && (
                <p className="text-xs text-amber-800 font-medium pt-1">
                  {unsyncedCount} {unsyncedCount === 1 ? 'item' : 'items'} waiting to sync. Click Sync now to back them up.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              disabled={isSyncing}
              onClick={() => void onSyncNow()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Syncing...' : 'Sync now'}</span>
            </button>

            {roadmap && (
              <button
                type="button"
                onClick={() => onNavigate('roadmap')}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
              >
                Open roadmap
              </button>
            )}

            <button
              type="button"
              disabled={isSyncing}
              onClick={() => void onSignOut()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer ml-auto"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign out</span>
            </button>
          </div>
        </section>
      )}

      {/* Reset option */}
      {roadmap && (
        <section className="border-t border-slate-200 pt-6">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-rose-700 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Reset roadmap and chat history</span>
            </button>
          ) : (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 space-y-3">
              <p className="text-sm text-rose-900">
                Are you sure? This permanently deletes your saved roadmap checklist, all advisor messages, and any escalation records so you can start completely fresh.
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={async () => {
                    await onResetAll();
                    setConfirmReset(false);
                  }}
                  className="px-4 py-2 text-xs font-medium text-white bg-rose-700 hover:bg-rose-800 rounded-lg transition-colors cursor-pointer"
                >
                  Yes, reset everything
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
