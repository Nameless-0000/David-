import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import {
  isValidQuizAnswers,
  type DevicePreference,
  type ExperienceLevel,
  type LearningGoal,
  type MainChallenge,
  type Motivation,
  type QuizAnswers,
  type WeeklyTime,
} from '../shared/catalog';

interface QuizScreenProps {
  initialAnswers: QuizAnswers | null;
  onComplete: (answers: QuizAnswers) => void;
  onCancel: () => void;
}

interface QuizOption<T extends string> {
  value: T;
  title: string;
  description: string;
}

interface QuizStepConfig {
  key: keyof QuizAnswers;
  shortLabel: string;
  question: string;
  helper: string;
  required?: boolean;
  options: Array<QuizOption<string>>;
}

function getQuizSteps(goal: LearningGoal | undefined): QuizStepConfig[] {
  const showMobilePlatform = goal === 'mobile' || goal === 'both';
  const isWebOnly = goal === 'web';

  const baseSteps: QuizStepConfig[] = [
    {
      key: 'goal',
      shortLabel: 'Goal',
      question: 'What do you most want to build?',
      helper: 'Pick what excites you most right now—you can always change it later.',
      required: true,
      options: [
        {
          value: 'web' satisfies LearningGoal,
          title: 'Websites and web apps',
          description: 'Things people open in a browser on a laptop or phone.',
        },
        {
          value: 'mobile' satisfies LearningGoal,
          title: 'Mobile phone apps',
          description: 'Apps people download onto an iPhone or Android device.',
        },
        {
          value: 'both' satisfies LearningGoal,
          title: 'Both websites and mobile apps',
          description: 'I want skills that let me move between web and phones without starting over.',
        },
      ],
    },
  ];

  if (showMobilePlatform) {
    baseSteps.push({
      key: 'devicePreference',
      shortLabel: 'Platform',
      question: 'Which mobile platform do you want to learn for?',
      helper: 'Choose one platform or keep both iOS and Android open.',
      required: goal === 'mobile',
      options: [
        {
          value: 'iphone' satisfies DevicePreference,
          title: 'iOS (iPhone)',
          description: 'Build native iPhone apps with Swift & SwiftUI (requires Xcode on a Mac).',
        },
        {
          value: 'android' satisfies DevicePreference,
          title: 'Android',
          description: 'Build native Android apps with Kotlin & Jetpack Compose.',
        },
        {
          value: 'unsure' satisfies DevicePreference,
          title: 'Both iOS and Android',
          description: 'Learn once with JavaScript & React Native to target both platforms.',
        },
      ],
    });
  }

  baseSteps.push(
    {
      key: 'experience',
      shortLabel: 'Experience',
      question: 'Where are you starting from today?',
      helper: 'Optional—this sets your first step so you don’t skip essentials or repeat work.',
      options: [
        {
          value: 'none' satisfies ExperienceLevel,
          title: 'Starting from zero',
          description: 'I have never written code or only watched a quick video.',
        },
        {
          value: 'html_css' satisfies ExperienceLevel,
          title: 'I know some HTML & CSS',
          description: 'I can put text, images, and basic colors on a web page.',
        },
        {
          value: 'more' satisfies ExperienceLevel,
          title: 'I know a bit more than basics',
          description: 'I have built small scripts, interactive pages, or taken an intro class.',
        },
      ],
    },
    {
      key: 'motivation',
      shortLabel: 'Why',
      question: 'Why are you learning to code?',
      helper: 'Optional—your advisor uses this to pace your roadmap realistically.',
      options: [
        {
          value: 'job' satisfies Motivation,
          title: 'Career switch or future work',
          description: 'I want steady, practical fundamentals I can keep building on.',
        },
        {
          value: 'hobby' satisfies Motivation,
          title: 'Personal project or hobby',
          description: 'I want to bring an idea to life at a comfortable pace.',
        },
        {
          value: 'school' satisfies Motivation,
          title: 'School or university project',
          description: 'I need a clear sequence that supports coursework or a class project.',
        },
      ],
    },
    {
      key: 'weeklyTime',
      shortLabel: 'Weekly time',
      question: 'How much time can you realistically set aside each week?',
      helper: 'Optional—steady short sessions beat marathon weekends. Used to estimate step length.',
      options: [
        {
          value: 'under_3' satisfies WeeklyTime,
          title: 'Under 3 hours per week',
          description: 'A few short sessions during evenings or weekends.',
        },
        {
          value: '3_to_6' satisfies WeeklyTime,
          title: '3 to 6 hours per week',
          description: 'Roughly 30–60 minutes on most days.',
        },
        {
          value: '7_to_12' satisfies WeeklyTime,
          title: '7 to 12 hours per week',
          description: 'Consistent daily practice of 1–2 hours.',
        },
        {
          value: 'over_12' satisfies WeeklyTime,
          title: 'More than 12 hours per week',
          description: 'Dedicated study blocks several days a week.',
        },
      ],
    },
    {
      key: 'mainChallenge',
      shortLabel: 'Challenge',
      question: 'What usually gets in your way when learning?',
      helper: 'Optional—helps your advisor give more useful nudges when you feel stuck.',
      options: [
        {
          value: 'too_many_choices' satisfies MainChallenge,
          title: 'Too many languages to pick from',
          description: 'I spend more time comparing options than actually starting.',
        },
        {
          value: 'stuck_basics' satisfies MainChallenge,
          title: 'Not sure what comes after the basics',
          description: 'I finish a beginner guide and freeze on the next step.',
        },
        {
          value: 'switching_when_hard' satisfies MainChallenge,
          title: 'I switch when things get hard',
          description: 'When a concept feels frustrating, I start hunting for an easier language.',
        },
        {
          value: 'unsure_next_step' satisfies MainChallenge,
          title: isWebOnly
            ? 'Unsure which web tools to learn first'
            : 'Unsure which language fits my goal',
          description: 'I want to make sure my first choice matches what I want to build.',
        },
      ],
    }
  );

  return baseSteps;
}

const DEFAULT_ANSWERS: Partial<QuizAnswers> = {};

function finalizeQuizAnswers(partial: Partial<QuizAnswers>): QuizAnswers | null {
  if (!partial.goal) return null;
  if (partial.goal === 'mobile' && !partial.devicePreference) return null;

  const candidate: QuizAnswers = {
    experience: partial.experience ?? 'none',
    goal: partial.goal,
    motivation: partial.motivation ?? 'hobby',
    weeklyTime: partial.weeklyTime ?? '3_to_6',
    devicePreference: partial.goal === 'web' ? 'unsure' : (partial.devicePreference ?? 'unsure'),
    mainChallenge: partial.mainChallenge ?? 'too_many_choices',
  };

  return isValidQuizAnswers(candidate) ? candidate : null;
}

export function QuizScreen({ initialAnswers, onComplete, onCancel }: QuizScreenProps) {
  const [answers, setAnswers] = useState<Partial<QuizAnswers>>(
    initialAnswers ?? DEFAULT_ANSWERS
  );
  const [activeKey, setActiveKey] = useState<keyof QuizAnswers>('goal');
  const [validationMessage, setValidationMessage] = useState<string | null>(null);

  const steps = getQuizSteps(answers.goal);
  const currentIdx = Math.max(
    0,
    steps.findIndex((s) => s.key === activeKey)
  );
  const currentStep = steps[currentIdx] ?? steps[0];
  const selectedValue = answers[currentStep.key];
  const isLastStep = currentIdx === steps.length - 1;
  const answeredCount = steps.filter((s) => Boolean(answers[s.key])).length;
  const progressPercent = Math.round((answeredCount / steps.length) * 100);
  const canBuildNow = finalizeQuizAnswers(answers) !== null;

  const handleSelect = (value: string) => {
    setAnswers((prev) => {
      const next: Partial<QuizAnswers> = { ...prev, [currentStep.key]: value };
      if (currentStep.key === 'goal' && value === 'web') {
        next.devicePreference = 'unsure';
      }
      return next;
    });
    setValidationMessage(null);
  };

  const handleJumpTo = (key: keyof QuizAnswers) => {
    setActiveKey(key);
    setValidationMessage(null);
  };

  const handleBuildRoadmap = () => {
    const finalized = finalizeQuizAnswers(answers);
    if (!finalized) {
      if (!answers.goal) {
        setActiveKey('goal');
        setValidationMessage('Pick what you want to build first so we can choose the right roadmap.');
      } else if (answers.goal === 'mobile' && !answers.devicePreference) {
        setActiveKey('devicePreference');
        setValidationMessage('Choose iOS, Android, or both so we can pick the best mobile path.');
      } else {
        setValidationMessage('Please pick a valid option before building your roadmap.');
      }
      return;
    }
    onComplete(finalized);
  };

  const handleNext = () => {
    if (currentStep.required && !selectedValue) {
      setValidationMessage('Please pick an option here so we can tailor the right roadmap.');
      return;
    }

    if (isLastStep) {
      handleBuildRoadmap();
    } else {
      setActiveKey(steps[currentIdx + 1].key);
      setValidationMessage(null);
    }
  };

  const handleSkip = () => {
    if (currentStep.required) return;
    setValidationMessage(null);
    if (isLastStep) {
      handleBuildRoadmap();
    } else {
      setActiveKey(steps[currentIdx + 1].key);
    }
  };

  const handleBack = () => {
    if (currentIdx === 0) {
      onCancel();
    } else {
      setActiveKey(steps[currentIdx - 1].key);
      setValidationMessage(null);
    }
  };

  return (
    <main className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
      <div className="space-y-7">
        {/* Flexible step jumper & progress */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-slate-600">
            <span className="font-medium tabular-nums">
              {answeredCount} of {steps.length} answered · Jump to any topic
            </span>
            <span className="tabular-nums">{progressPercent}% complete</span>
          </div>
          <div
            className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden"
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Quiz progress"
          >
            <div
              className="h-full bg-sky-700 transition-all duration-200"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <nav aria-label="Quiz questions" className="flex flex-wrap gap-2 pt-1">
            {steps.map((step) => {
              const isCurrent = step.key === currentStep.key;
              const isAnswered = Boolean(answers[step.key]);
              return (
                <button
                  key={step.key}
                  type="button"
                  onClick={() => handleJumpTo(step.key)}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-sky-700 text-white border-sky-700'
                      : isAnswered
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {isAnswered && !isCurrent && (
                    <Check className="w-3 h-3 shrink-0" strokeWidth={2.5} />
                  )}
                  <span>{step.shortLabel}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Question */}
        <div className="space-y-2.5">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            {currentStep.question}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            {currentStep.helper}
          </p>
        </div>

        {/* Options */}
        <fieldset className="space-y-3">
          <legend className="sr-only">{currentStep.question}</legend>
          {currentStep.options.map((option) => {
            const isSelected = selectedValue === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => handleSelect(option.value)}
                className={`w-full text-left p-5 rounded-xl border transition-colors flex items-start justify-between gap-4 cursor-pointer min-h-[72px] ${
                  isSelected
                    ? 'bg-sky-50/70 border-sky-700'
                    : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
                }`}
              >
                <div className="space-y-1">
                  <div className="text-base font-semibold text-slate-900">
                    {option.title}
                  </div>
                  <div className="text-sm text-slate-600 leading-relaxed">
                    {option.description}
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className={`mt-0.5 w-6 h-6 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                    isSelected
                      ? 'bg-sky-700 border-sky-700 text-white'
                      : 'border-slate-300 bg-white'
                  }`}
                >
                  {isSelected && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                </span>
              </button>
            );
          })}
        </fieldset>

        {validationMessage && (
          <p role="alert" className="text-sm text-rose-700 font-medium">
            {validationMessage}
          </p>
        )}

        {/* Flexible navigation controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{currentIdx === 0 ? 'Back' : 'Previous'}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            {!currentStep.required && !isLastStep && (
              <button
                type="button"
                onClick={handleSkip}
                className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Skip for now
              </button>
            )}

            {canBuildNow && !isLastStep && (
              <button
                type="button"
                onClick={handleBuildRoadmap}
                className="px-4 py-2.5 text-sm font-medium text-sky-700 bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-lg transition-colors cursor-pointer"
              >
                Build roadmap now
              </button>
            )}

            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors cursor-pointer"
            >
              <span>{isLastStep ? 'Build my roadmap' : 'Next question'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
