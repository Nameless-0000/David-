import { useState } from 'react';
import { ArrowRight, Compass, Smartphone, Globe } from 'lucide-react';
import type { AppScreen } from '../lib/types';

interface WelcomeScreenProps {
  hasRoadmap: boolean;
  activePathTitle: string | null;
  completedCount: number;
  totalSteps: number;
  onStartQuiz: () => void;
  onNavigate: (screen: AppScreen) => void;
}

const HERO_IMAGE = '/src/assets/images/hero_learning_desk_1797707877492.jpg';
const WEB_IMAGE = '/src/assets/images/track_web_visual_1797707877804.jpg';
const MOBILE_IMAGE = '/src/assets/images/track_mobile_visual_1797707878430.jpg';

export function WelcomeScreen({
  hasRoadmap,
  activePathTitle,
  completedCount,
  totalSteps,
  onStartQuiz,
  onNavigate,
}: WelcomeScreenProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [webImgFailed, setWebImgFailed] = useState(false);
  const [mobileImgFailed, setMobileImgFailed] = useState(false);

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 space-y-20">
      {/* Split Hero */}
      <section className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
          <p className="text-sm font-medium text-sky-700">
            For beginners, career switchers, and students
          </p>

          <h1
            className="font-display font-semibold tracking-tight text-slate-900 leading-[1.08]"
            style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.6rem)' }}
          >
            Stop guessing which coding language to learn first.
          </h1>

          <p className="text-base sm:text-lg leading-relaxed text-slate-600 max-w-xl">
            Answer six short questions about your experience, goal, and weekly schedule. You get one clear web or mobile roadmap, free official resources for every step, and a calm advisor to help you stay on track.
          </p>

          <div className="flex flex-wrap items-center gap-5 pt-2">
            <button
              type="button"
              onClick={onStartQuiz}
              className="inline-flex items-center gap-2.5 px-6 py-3 text-sm sm:text-base font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{hasRoadmap ? 'Retake starting quiz' : 'Start the 6-question quiz'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {hasRoadmap && (
              <button
                type="button"
                onClick={() => onNavigate('roadmap')}
                className="text-sm sm:text-base font-medium text-slate-700 hover:text-sky-700 underline underline-offset-4 decoration-slate-300 hover:decoration-sky-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Resume roadmap ({completedCount}/{totalSteps})
              </button>
            )}
          </div>

          {hasRoadmap && activePathTitle && (
            <p className="text-sm text-slate-500">
              Current plan: <span className="font-medium text-slate-800">{activePathTitle}</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span className="tabular-nums">{completedCount} of {totalSteps} steps ticked off</span>
            </p>
          )}
        </div>

        <div className="lg:col-span-6">
          <div className="relative h-full min-h-[280px] sm:min-h-[360px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
            {!heroImgFailed ? (
              <img
                src={HERO_IMAGE}
                alt="Sunlit beginner coding desk with a laptop and a notebook showing a simple step-by-step flowchart"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-slate-100 via-sky-50 to-slate-200">
                <Compass className="w-10 h-10 text-sky-700 mb-3" />
                <p className="font-display text-lg font-semibold text-slate-900">
                  One clear learning path
                </p>
                <p className="text-sm text-slate-600 mt-1 max-w-xs">
                  Pick your starting point once and focus on steady, manageable steps.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="border-t border-slate-200 pt-12">
        <div className="grid md:grid-cols-3 gap-8 lg:gap-12">
          <div className="space-y-2.5">
            <p className="font-mono text-xs text-slate-500 tabular-nums">01</p>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Take the 6-question quiz
            </h2>
            <p className="text-sm sm:text-base leading-relaxed text-slate-600">
              Share your starting level, whether you want websites or mobile apps, how many hours you have each week, and what usually slows you down.
            </p>
          </div>
          <div className="space-y-2.5">
            <p className="font-mono text-xs text-slate-500 tabular-nums">02</p>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Follow one clear checklist
            </h2>
            <p className="text-sm sm:text-base leading-relaxed text-slate-600">
              Get a fixed, beginner-tested roadmap with a short reason for each step, verified free resources, and checkboxes to tick off as you go.
            </p>
          </div>
          <div className="space-y-2.5">
            <p className="font-mono text-xs text-slate-500 tabular-nums">03</p>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Stay steady with the advisor
            </h2>
            <p className="text-sm sm:text-base leading-relaxed text-slate-600">
              Ask why a step matters, check before switching languages when things feel tough, or adjust your roadmap cleanly if your real goal changes.
            </p>
          </div>
        </div>
      </section>

      {/* Approved MVP Tracks */}
      <section className="space-y-8 border-t border-slate-200 pt-12">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Two focused paths, zero guesswork
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            CodePath Guide only recommends from approved, beginner-friendly tracks with free official documentation—so you never get lost chasing random tutorials.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          <article className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <div className="aspect-[16/9] bg-slate-50 border-b border-slate-200 overflow-hidden">
              {!webImgFailed ? (
                <img
                  src={WEB_IMAGE}
                  alt="Isometric illustration of stacked web browser layers forming a clear stepping-stone path"
                  referrerPolicy="no-referrer"
                  onError={() => setWebImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-50 to-sky-50">
                  <Globe className="w-10 h-10 text-sky-700" />
                </div>
              )}
            </div>
            <div className="p-6 flex-1 flex flex-col space-y-3">
              <div className="text-xs text-slate-500 flex items-center gap-2">
                <span>Web track</span>
                <span aria-hidden="true">·</span>
                <span>4 steps</span>
                <span aria-hidden="true">·</span>
                <span>Starts from zero or HTML/CSS</span>
              </div>
              <h3 className="font-display text-xl font-semibold text-slate-900">
                Web Development Path
              </h3>
              <p className="text-sm leading-relaxed text-slate-600 flex-1">
                HTML & CSS → JavaScript → React → Node.js. Built for making websites, interactive tools, and browser apps without hopping between languages.
              </p>
            </div>
          </article>

          <article className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <div className="aspect-[16/9] bg-slate-50 border-b border-slate-200 overflow-hidden">
              {!mobileImgFailed ? (
                <img
                  src={MOBILE_IMAGE}
                  alt="Isometric illustration of two minimalist smartphone frames connected by step arrows"
                  referrerPolicy="no-referrer"
                  onError={() => setMobileImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-50 to-sky-50">
                  <Smartphone className="w-10 h-10 text-sky-700" />
                </div>
              )}
            </div>
            <div className="p-6 flex-1 flex flex-col space-y-3">
              <div className="text-xs text-slate-500 flex items-center gap-2">
                <span>Mobile track</span>
                <span aria-hidden="true">·</span>
                <span>3–4 steps</span>
                <span aria-hidden="true">·</span>
                <span>iPhone, Android, or both</span>
              </div>
              <h3 className="font-display text-xl font-semibold text-slate-900">
                Mobile App Development Path
              </h3>
              <p className="text-sm leading-relaxed text-slate-600 flex-1">
                JavaScript → React → React Native for both phones (or web + mobile), with dedicated Kotlin (Android) and Swift (iPhone) paths when you have a clear device preference.
              </p>
            </div>
          </article>
        </div>
      </section>
    </main>
  );
}
