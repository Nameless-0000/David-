import {
  ArrowRight,
  Check,
  ExternalLink,
  MessageSquare,
  RotateCcw,
  BookmarkCheck,
  Info,
} from 'lucide-react';
import {
  APPROVED_ROADMAPS,
  DEVICE_LABELS,
  EXPERIENCE_LABELS,
  GOAL_LABELS,
  WEEKLY_HOURS_MAP,
  estimateStepWeeks,
} from '../shared/catalog';
import type { ActiveRoadmapState, AppScreen } from '../lib/types';

interface RoadmapScreenProps {
  roadmap: ActiveRoadmapState;
  isSignedIn: boolean;
  onToggleStep: (stepId: string) => void;
  onAskAboutStep: (prompt: string) => void;
  onRetakeQuiz: () => void;
  onNavigate: (screen: AppScreen) => void;
}

export function RoadmapScreen({
  roadmap,
  isSignedIn,
  onToggleStep,
  onAskAboutStep,
  onRetakeQuiz,
  onNavigate,
}: RoadmapScreenProps) {
  const activePath = APPROVED_ROADMAPS[roadmap.pathId];
  const completedSet = new Set(roadmap.completedStepIds);
  const completedCount = activePath.steps.filter((s) => completedSet.has(s.id)).length;
  const totalSteps = activePath.steps.length;
  const progressPct = totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;

  const focusStep =
    activePath.steps.find(
      (s, idx) => idx >= roadmap.startStepIndex && !completedSet.has(s.id)
    ) ??
    activePath.steps.find((s) => !completedSet.has(s.id)) ??
    null;

  const totalEstimatedWeeks = activePath.steps.reduce((sum, s, idx) => {
    if (completedSet.has(s.id) || idx < roadmap.startStepIndex) return sum;
    return sum + estimateStepWeeks(s.baseHours, roadmap.quizAnswers.weeklyTime);
  }, 0);

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      {/* Header & Summary */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-600">
          <span>{activePath.category} track</span>
          <span aria-hidden="true">·</span>
          <span>{EXPERIENCE_LABELS[roadmap.quizAnswers.experience]}</span>
          <span aria-hidden="true">·</span>
          <span>{WEEKLY_HOURS_MAP[roadmap.quizAnswers.weeklyTime].label}</span>
          {roadmap.quizAnswers.goal !== 'web' && (
            <>
              <span aria-hidden="true">·</span>
              <span>Device: {DEVICE_LABELS[roadmap.quizAnswers.devicePreference]}</span>
            </>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-5">
          <div className="space-y-2">
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900">
              {activePath.title}
            </h1>
            <p className="text-base text-slate-600">
              {activePath.summary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onRetakeQuiz}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retake quiz</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('chat')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Ask advisor</span>
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="text-sm font-medium text-slate-900 tabular-nums">
              {completedCount} of {totalSteps} steps completed ({progressPct}%)
            </div>
            <div className="text-xs sm:text-sm text-slate-500 tabular-nums">
              {focusStep
                ? `Roughly ${totalEstimatedWeeks} ${totalEstimatedWeeks === 1 ? 'week' : 'weeks'} remaining at your pace`
                : 'Every step on this roadmap is ticked off'}
            </div>
          </div>
          <div
            className="h-2 w-full bg-slate-100 rounded-full overflow-hidden"
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Roadmap completion"
          >
            <div
              className="h-full bg-emerald-700 transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Reason & Clarifying Note */}
        <div className="bg-slate-100/80 border border-slate-200 rounded-xl p-5 space-y-2.5">
          <div className="flex items-start gap-3">
            <Info className="w-4 h-4 text-sky-700 mt-0.5 shrink-0" />
            <div className="space-y-1.5 text-sm leading-relaxed text-slate-700">
              <p className="font-semibold text-slate-900">
                Why this roadmap fits your goal ({GOAL_LABELS[roadmap.quizAnswers.goal]})
              </p>
              <p>{roadmap.selectionReason}</p>
              {(roadmap.clarifyingNotes?.length > 0
                ? roadmap.clarifyingNotes
                : roadmap.clarifyingNote
                  ? [roadmap.clarifyingNote]
                  : []
              ).map((note, idx) => (
                <p key={idx} className="text-slate-600 pt-1">
                  {note}
                </p>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Checklist Steps */}
      <section className="space-y-5" aria-label="Roadmap steps">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-slate-900">
            Your step-by-step checklist
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Tick each step once you feel comfortable with the basics
          </p>
        </div>

        <ol className="space-y-4">
          {activePath.steps.map((step, idx) => {
            const isDone = completedSet.has(step.id);
            const isFocus = focusStep?.id === step.id;
            const isSkippedStart = !isDone && idx < roadmap.startStepIndex;
            const weeks = estimateStepWeeks(step.baseHours, roadmap.quizAnswers.weeklyTime);

            const statusLabel = isDone
              ? 'Completed'
              : isFocus
                ? idx === roadmap.startStepIndex
                  ? 'Start here'
                  : 'Current step'
                : isSkippedStart
                  ? 'Optional review'
                  : 'Up next';

            return (
              <li
                key={step.id}
                className={`bg-white border rounded-xl p-5 sm:p-6 transition-colors ${
                  isFocus
                    ? 'border-sky-700'
                    : isDone
                      ? 'border-emerald-200 bg-emerald-50/20'
                      : 'border-slate-200'
                }`}
              >
                <div className="flex items-start gap-4">
                  {/* Tick-off checkbox */}
                  <button
                    type="button"
                    onClick={() => onToggleStep(step.id)}
                    aria-pressed={isDone}
                    aria-label={isDone ? `Mark ${step.title} as incomplete` : `Mark ${step.title} as complete`}
                    className={`mt-1 w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                      isDone
                        ? 'bg-emerald-700 border-emerald-700 text-white'
                        : 'bg-white border-slate-300 hover:border-sky-700 text-transparent hover:text-slate-300'
                    }`}
                  >
                    <Check className="w-4 h-4" strokeWidth={2.5} />
                  </button>

                  <div className="flex-1 min-w-0 space-y-4">
                    {/* Metadata + Title */}
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono tabular-nums">Step {step.order}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            isDone
                              ? 'font-semibold text-emerald-700'
                              : isFocus
                                ? 'font-semibold text-sky-700'
                                : 'text-slate-600'
                          }
                        >
                          {statusLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {isSkippedStart
                            ? `Optional review · ~${weeks} ${weeks === 1 ? 'wk' : 'wks'} (not counted)`
                            : `Est. ${weeks} ${weeks === 1 ? 'week' : 'weeks'}`}
                        </span>
                      </div>

                      <h3
                        className={`font-display text-xl font-semibold ${
                          isDone ? 'text-slate-700 line-through decoration-emerald-700/40' : 'text-slate-900'
                        }`}
                      >
                        {step.title}
                      </h3>
                      <p className="text-sm text-slate-600">{step.tagline}</p>
                    </div>

                    {/* Why it matters */}
                    <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-sm">
                      <div className="space-y-1">
                        <p className="font-semibold text-slate-900">Why this step matters</p>
                        <p className="text-slate-600 leading-relaxed">{step.reason}</p>
                      </div>
                      <div className="space-y-1">
                        <p className="font-semibold text-slate-900">What you can build</p>
                        <p className="text-slate-600 leading-relaxed">{step.whatYouBuild}</p>
                      </div>
                    </div>

                    {/* Free resources */}
                    <div className="pt-3 border-t border-slate-100 space-y-2.5">
                      <p className="text-xs font-semibold text-slate-700">
                        Free official resources
                      </p>
                      <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                        {step.resources.map((resource) => (
                          <li key={resource.id}>
                            <a
                              href={resource.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-between gap-3 px-4 py-3 bg-slate-50/50 hover:bg-sky-50/60 transition-colors"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-slate-900 truncate">
                                  {resource.title}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {resource.provider} · {resource.format}
                                </p>
                              </div>
                              <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Step footer actions */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => onToggleStep(step.id)}
                        className="text-xs sm:text-sm font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4 decoration-slate-300 cursor-pointer"
                      >
                        {isDone ? 'Undo tick' : 'Tick step as completed'}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onAskAboutStep(
                            `Can you explain why Step ${step.order} (${step.title}) matters for my goal and how I should approach it with ${WEEKLY_HOURS_MAP[roadmap.quizAnswers.weeklyTime].label}?`
                          )
                        }
                        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-sky-700 hover:text-sky-800 cursor-pointer"
                      >
                        <span>Ask advisor about this step</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Quiet Save Progress Prompt for Guests */}
      {!isSignedIn && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <BookmarkCheck className="w-5 h-5 text-sky-700 mt-0.5 shrink-0" />
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Save your progress to an account
              </h2>
              <p className="text-sm text-slate-600">
                Right now your checklist is saved only in this browser. Sign in to keep it backed up across devices.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('save')}
            className="px-5 py-2.5 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Save progress
          </button>
        </section>
      )}
    </main>
  );
}
