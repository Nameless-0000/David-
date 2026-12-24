export type ExperienceLevel = 'none' | 'html_css' | 'more';
export type LearningGoal = 'web' | 'mobile' | 'both';
export type Motivation = 'job' | 'hobby' | 'school';
export type WeeklyTime = 'under_3' | '3_to_6' | '7_to_12' | 'over_12';
export type DevicePreference = 'iphone' | 'android' | 'unsure';
export type MainChallenge =
  | 'too_many_choices'
  | 'stuck_basics'
  | 'switching_when_hard'
  | 'unsure_next_step';

export type RoadmapPathId =
  | 'web'
  | 'mobile-react-native'
  | 'mobile-kotlin'
  | 'mobile-swift';

export type ResponseType =
  | 'guidance'
  | 'clarify'
  | 'encourage'
  | 'out_of_scope'
  | 'proposal'
  | 'flagged_for_human'
  | 'user';

export interface QuizAnswers {
  experience: ExperienceLevel;
  goal: LearningGoal;
  motivation: Motivation;
  weeklyTime: WeeklyTime;
  devicePreference: DevicePreference;
  mainChallenge: MainChallenge;
}

export interface LearningResource {
  id: string;
  title: string;
  provider: string;
  url: string;
  format: 'Interactive course' | 'Official guide' | 'Structured path';
}

export interface RoadmapStep {
  id: string;
  order: number;
  title: string;
  tagline: string;
  reason: string;
  whatYouBuild: string;
  baseHours: number;
  resources: LearningResource[];
}

export interface RoadmapPathDefinition {
  id: RoadmapPathId;
  category: 'Web' | 'Mobile';
  title: string;
  shortTitle: string;
  summary: string;
  bestFor: string;
  steps: RoadmapStep[];
}

export interface ProposedRoadmapAction {
  targetPathId: RoadmapPathId;
  targetStartStepIndex: number;
  reason: string;
}

export type EscalationCategory =
  | 'out_of_capabilities'
  | 'insufficient_information'
  | 'ambiguous_request'
  | 'conflicting_information'
  | 'requires_human_authorisation'
  | 'unsafe_or_high_stakes'
  | 'repeated_failure'
  | 'unreliable_answer';

export type EscalationStatus =
  | 'pending_human_review'
  | 'resolved'
  | 'dismissed';

export type EscalationTriggerSource = 'model' | 'server_guard';

export interface EscalationPayload {
  id: string;
  action: 'flag_for_human';
  category: EscalationCategory;
  reason: string;
  context: string;
  requiredIntervention: string;
  status: EscalationStatus;
  fingerprint: string;
  triggeredBy: EscalationTriggerSource;
  notificationSent: boolean;
  createdAtMs: number;
  isDuplicate?: boolean;
}

export interface MentorCommunity {
  name: string;
  description: string;
  url: string;
}

export const WEEKLY_HOURS_MAP: Record<WeeklyTime, { label: string; avgHours: number }> = {
  under_3: { label: 'Under 3 hrs / week', avgHours: 2.5 },
  '3_to_6': { label: '3–6 hrs / week', avgHours: 4.5 },
  '7_to_12': { label: '7–12 hrs / week', avgHours: 9 },
  over_12: { label: '12+ hrs / week', avgHours: 14 },
};

export const EXPERIENCE_LABELS: Record<ExperienceLevel, string> = {
  none: 'Starting from zero',
  html_css: 'Know some HTML & CSS',
  more: 'Built small scripts or pages',
};

export const GOAL_LABELS: Record<LearningGoal, string> = {
  web: 'Websites',
  mobile: 'Mobile apps',
  both: 'Both web & mobile',
};

export const MOTIVATION_LABELS: Record<Motivation, string> = {
  job: 'Career change / future work',
  hobby: 'Personal project / hobby',
  school: 'School or university project',
};

export const DEVICE_LABELS: Record<DevicePreference, string> = {
  iphone: 'iPhone',
  android: 'Android',
  unsure: 'Not sure yet',
};

export const CHALLENGE_LABELS: Record<MainChallenge, string> = {
  too_many_choices: 'Too many languages to pick from',
  stuck_basics: 'Confused about what comes after basics',
  switching_when_hard: 'I switch languages when it gets hard',
  unsure_next_step: 'Unsure which fits web vs. mobile',
};

export const MENTOR_COMMUNITIES: MentorCommunity[] = [
  {
    name: 'freeCodeCamp Forum',
    description: 'Friendly beginner Q&A threads reviewed by volunteer learners and experienced developers.',
    url: 'https://forum.freecodecamp.org/',
  },
  {
    name: 'The Odin Project Community',
    description: 'Overview page linking to free web foundations and instructions to join their peer Discord server.',
    url: 'https://www.theodinproject.com/about',
  },
  {
    name: 'MDN Community & Learning',
    description: 'Trusted, ad-free documentation and community guidance for web standards.',
    url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development',
  },
];

export const APPROVED_ROADMAPS: Record<RoadmapPathId, RoadmapPathDefinition> = {
  web: {
    id: 'web',
    category: 'Web',
    title: 'Web Development Path',
    shortTitle: 'Web path',
    summary: 'HTML & CSS → JavaScript → React → Node.js',
    bestFor: 'Learners building websites, browser tools, and full-stack web apps.',
    steps: [
      {
        id: 'web-html-css',
        order: 1,
        title: 'HTML & CSS',
        tagline: 'Structure and style pages you can open in any browser',
        reason: 'Every website starts with HTML for content and CSS for layout and color. You see visual results within your first hour, which builds early confidence.',
        whatYouBuild: 'A clean personal profile page or recipe layout that fits both desktop and phone screens.',
        baseHours: 24,
        resources: [
          {
            id: 'res-mdn-html',
            title: 'Learn Web Development: Core Modules',
            provider: 'MDN Web Docs',
            url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development',
            format: 'Official guide',
          },
          {
            id: 'res-fcc-rwd',
            title: 'Responsive Web Design Certification',
            provider: 'freeCodeCamp',
            url: 'https://www.freecodecamp.org/learn/2022/responsive-web-design/',
            format: 'Interactive course',
          },
          {
            id: 'res-top-foundations',
            title: 'Foundations Path (HTML & CSS)',
            provider: 'The Odin Project',
            url: 'https://www.theodinproject.com/paths/foundations/courses/foundations',
            format: 'Structured path',
          },
        ],
      },
      {
        id: 'web-javascript',
        order: 2,
        title: 'JavaScript',
        tagline: 'Add logic, buttons, forms, and real interactivity',
        reason: 'JavaScript is the only programming language built into every web browser. Mastering the basics here lets you build interactive websites and powers both React and Node.js later in this path.',
        whatYouBuild: 'An interactive quiz card, unit converter, or simple browser to-do checklist.',
        baseHours: 45,
        resources: [
          {
            id: 'res-jsinfo',
            title: 'The Modern JavaScript Tutorial (Part 1)',
            provider: 'javascript.info',
            url: 'https://javascript.info/',
            format: 'Official guide',
          },
          {
            id: 'res-mdn-js',
            title: 'JavaScript First Steps',
            provider: 'MDN Web Docs',
            url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting',
            format: 'Official guide',
          },
          {
            id: 'res-fcc-js',
            title: 'JavaScript Algorithms and Data Structures',
            provider: 'freeCodeCamp',
            url: 'https://www.freecodecamp.org/learn/javascript-algorithms-and-data-structures-v8/',
            format: 'Interactive course',
          },
        ],
      },
      {
        id: 'web-react',
        order: 3,
        title: 'React',
        tagline: 'Organize growing interfaces into reusable pieces',
        reason: 'Once a page has many screens and moving parts, plain JavaScript gets messy. React helps you think in small, tidy components you can reuse.',
        whatYouBuild: 'A multi-view habit tracker or note organizer that updates immediately when clicked.',
        baseHours: 40,
        resources: [
          {
            id: 'res-react-learn',
            title: 'Quick Start & Thinking in React',
            provider: 'React Docs',
            url: 'https://react.dev/learn',
            format: 'Official guide',
          },
          {
            id: 'res-react-ttt',
            title: 'Tutorial: Build Tic-Tac-Toe',
            provider: 'React Docs',
            url: 'https://react.dev/learn/tutorial-tic-tac-toe',
            format: 'Interactive course',
          },
        ],
      },
      {
        id: 'web-nodejs',
        order: 4,
        title: 'Node.js',
        tagline: 'Run JavaScript on a server to save data and handle requests',
        reason: 'Node.js lets you build the behind-the-scenes logic for your website using the same JavaScript you already learned—no brand-new language required.',
        whatYouBuild: 'A simple API that stores and returns bookmarks or checklist items.',
        baseHours: 36,
        resources: [
          {
            id: 'res-node-learn',
            title: 'Introduction to Node.js',
            provider: 'Node.js Docs',
            url: 'https://nodejs.org/en/learn/getting-started/introduction-to-nodejs',
            format: 'Official guide',
          },
          {
            id: 'res-mdn-express',
            title: 'Express Web Framework Tutorial',
            provider: 'MDN Web Docs',
            url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Server-side/Express_Nodejs',
            format: 'Structured path',
          },
        ],
      },
    ],
  },
  'mobile-react-native': {
    id: 'mobile-react-native',
    category: 'Mobile',
    title: 'Mobile Path (Cross-Platform)',
    shortTitle: 'React Native path',
    summary: 'JavaScript → React → React Native → Expo Basics',
    bestFor: 'Learners building apps for both iPhone and Android—or keeping the door open to web too.',
    steps: [
      {
        id: 'rn-javascript',
        order: 1,
        title: 'JavaScript',
        tagline: 'Learn core programming logic in a beginner-friendly language',
        reason: 'Starting with JavaScript lets you build for iPhone, Android, and websites with one language instead of splitting your focus early.',
        whatYouBuild: 'Small console exercises, a tip splitter, or a basic logic quiz.',
        baseHours: 45,
        resources: [
          {
            id: 'res-rn-jsinfo',
            title: 'The Modern JavaScript Tutorial (Part 1)',
            provider: 'javascript.info',
            url: 'https://javascript.info/',
            format: 'Official guide',
          },
          {
            id: 'res-rn-mdn-js',
            title: 'JavaScript First Steps',
            provider: 'MDN Web Docs',
            url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting',
            format: 'Official guide',
          },
        ],
      },
      {
        id: 'rn-react',
        order: 2,
        title: 'React Fundamentals',
        tagline: 'Think in components, props, and state before touching mobile tooling',
        reason: 'React Native uses the exact same component mindset as React. Learning state and props first makes mobile screens click much faster.',
        whatYouBuild: 'A simple interactive counter, list filter, or flashcard component.',
        baseHours: 30,
        resources: [
          {
            id: 'res-rn-react-learn',
            title: 'Quick Start & Describing the UI',
            provider: 'React Docs',
            url: 'https://react.dev/learn',
            format: 'Official guide',
          },
          {
            id: 'res-rn-react-state',
            title: 'Managing State',
            provider: 'React Docs',
            url: 'https://react.dev/learn/managing-state',
            format: 'Official guide',
          },
        ],
      },
      {
        id: 'rn-core',
        order: 3,
        title: 'React Native',
        tagline: 'Build real phone screens using native mobile components',
        reason: 'React Native turns your JavaScript and React skills into real iOS and Android apps without having to learn Swift and Kotlin separately.',
        whatYouBuild: 'A mobile goal tracker or daily reading list running right on your phone.',
        baseHours: 40,
        resources: [
          {
            id: 'res-rn-basics',
            title: 'Learn the Basics',
            provider: 'React Native Docs',
            url: 'https://reactnative.dev/docs/tutorial',
            format: 'Official guide',
          },
          {
            id: 'res-rn-components',
            title: 'Core Components and APIs',
            provider: 'React Native Docs',
            url: 'https://reactnative.dev/docs/components-and-apis',
            format: 'Official guide',
          },
        ],
      },
      {
        id: 'rn-expo',
        order: 4,
        title: 'App Navigation & Expo Basics',
        tagline: 'Connect multiple screens, icons, and test on your real device',
        reason: 'Expo removes painful mobile setup so you can focus on building multi-screen apps and sharing a working preview with friends.',
        whatYouBuild: 'A multi-tab mobile app with saved local preferences.',
        baseHours: 28,
        resources: [
          {
            id: 'res-expo-tutorial',
            title: 'Create Your First App',
            provider: 'Expo Docs',
            url: 'https://docs.expo.dev/tutorial/introduction/',
            format: 'Structured path',
          },
          {
            id: 'res-expo-router',
            title: 'Expo Router Introduction',
            provider: 'Expo Docs',
            url: 'https://docs.expo.dev/router/introduction/',
            format: 'Official guide',
          },
        ],
      },
    ],
  },
  'mobile-kotlin': {
    id: 'mobile-kotlin',
    category: 'Mobile',
    title: 'Mobile Path (Android with Kotlin)',
    shortTitle: 'Kotlin path',
    summary: 'Kotlin Basics → Jetpack Compose → Android App Essentials',
    bestFor: 'Learners who specifically want to build native Android phone apps.',
    steps: [
      {
        id: 'kt-basics',
        order: 1,
        title: 'Kotlin Basics',
        tagline: 'Learn Google’s modern, readable language for Android',
        reason: 'Kotlin is concise and catches common beginner mistakes early. It is the official first choice for native Android development.',
        whatYouBuild: 'Small console exercises covering variables, conditions, loops, and functions.',
        baseHours: 36,
        resources: [
          {
            id: 'res-kt-tour',
            title: 'Kotlin Tour for Beginners',
            provider: 'Kotlin Docs',
            url: 'https://kotlinlang.org/docs/kotlin-tour-welcome.html',
            format: 'Official guide',
          },
          {
            id: 'res-android-kt',
            title: 'Android Basics with Compose: Intro to Kotlin',
            provider: 'Android Developers',
            url: 'https://developer.android.com/courses/android-basics-compose/course',
            format: 'Structured path',
          },
        ],
      },
      {
        id: 'kt-compose',
        order: 2,
        title: 'Android Layouts with Jetpack Compose',
        tagline: 'Design crisp phone screens with simple Kotlin functions',
        reason: 'Jetpack Compose lets you describe buttons, text, and cards cleanly in code and preview changes quickly inside Android Studio.',
        whatYouBuild: 'A business card screen and interactive tip calculator for Android.',
        baseHours: 40,
        resources: [
          {
            id: 'res-compose-tutorial',
            title: 'Jetpack Compose Tutorial',
            provider: 'Android Developers',
            url: 'https://developer.android.com/develop/ui/compose/tutorial',
            format: 'Official guide',
          },
          {
            id: 'res-compose-course',
            title: 'Building App UI Pathway',
            provider: 'Android Developers',
            url: 'https://developer.android.com/courses/android-basics-compose/unit-2',
            format: 'Structured path',
          },
        ],
      },
      {
        id: 'kt-essentials',
        order: 3,
        title: 'Android Navigation & State',
        tagline: 'Move between screens and keep user data in sync',
        reason: 'Real phone apps handle multiple screens and remember what users tap. This step bridges simple exercises into complete apps.',
        whatYouBuild: 'A multi-screen study list or habit checklist running on an Android phone or emulator.',
        baseHours: 34,
        resources: [
          {
            id: 'res-android-nav',
            title: 'Navigation and App Architecture',
            provider: 'Android Developers',
            url: 'https://developer.android.com/courses/android-basics-compose/unit-4',
            format: 'Structured path',
          },
        ],
      },
    ],
  },
  'mobile-swift': {
    id: 'mobile-swift',
    category: 'Mobile',
    title: 'Mobile Path (iPhone with Swift)',
    shortTitle: 'Swift path',
    summary: 'Swift Basics → SwiftUI → iOS App Essentials',
    bestFor: 'Learners on a Mac who specifically want to build native iPhone apps.',
    steps: [
      {
        id: 'sw-basics',
        order: 1,
        title: 'Swift Basics',
        tagline: 'Learn Apple’s clear, safety-first language for iPhone',
        reason: 'Swift reads almost like plain English and protects beginners from many common crashes. Note: full iPhone app building uses Xcode on a Mac.',
        whatYouBuild: 'Small playgrounds practicing types, conditions, loops, and functions.',
        baseHours: 36,
        resources: [
          {
            id: 'res-swift-tour',
            title: 'A Swift Tour',
            provider: 'Swift.org',
            url: 'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/guidedtour/',
            format: 'Official guide',
          },
          {
            id: 'res-apple-swift',
            title: 'Develop in Swift Tutorials',
            provider: 'Apple Developer',
            url: 'https://developer.apple.com/tutorials/develop-in-swift',
            format: 'Structured path',
          },
        ],
      },
      {
        id: 'sw-swiftui',
        order: 2,
        title: 'iPhone Layouts with SwiftUI',
        tagline: 'Assemble clean, native iPhone interfaces with live previews',
        reason: 'SwiftUI lets you see your iPhone screen update live as you edit your layout, making learning visual and rewarding.',
        whatYouBuild: 'A landmark card app or daily focus timer with clean iOS styling.',
        baseHours: 40,
        resources: [
          {
            id: 'res-swiftui-tut',
            title: 'Introducing SwiftUI',
            provider: 'Apple Developer',
            url: 'https://developer.apple.com/tutorials/swiftui',
            format: 'Interactive course',
          },
        ],
      },
      {
        id: 'sw-essentials',
        order: 3,
        title: 'iOS Navigation & Local State',
        tagline: 'Handle lists, taps, and multiple screens reliably',
        reason: 'Combining lists, navigation, and saved preferences gives you everything you need to finish a personal iPhone app.',
        whatYouBuild: 'A multi-screen reading tracker or checklist app running in the iOS Simulator.',
        baseHours: 34,
        resources: [
          {
            id: 'res-apple-appdev',
            title: 'App Dev Training (SwiftUI)',
            provider: 'Apple Developer',
            url: 'https://developer.apple.com/tutorials/app-dev-training',
            format: 'Structured path',
          },
        ],
      },
    ],
  },
};

export interface RoadmapSelection {
  pathId: RoadmapPathId;
  startStepIndex: number;
  selectionReason: string;
  clarifyingNote: string | null;
  clarifyingNotes: string[];
}

export function selectInitialRoadmap(answers: QuizAnswers): RoadmapSelection {
  const { experience, goal, devicePreference, mainChallenge } = answers;

  let pathId: RoadmapPathId = 'web';
  let selectionReason = '';
  const clarifyingNotes: string[] = [];

  if (goal === 'web') {
    pathId = 'web';
    selectionReason = 'You chose websites as your goal, so we placed you on the Web Development Path—one clear language progression without distractions.';
  } else if (goal === 'both') {
    pathId = 'mobile-react-native';
    selectionReason = 'Because you want both web and mobile apps, we chose the JavaScript → React → React Native path. Every step you finish works for websites and phones alike.';
    clarifyingNotes.push('You selected both web and mobile. If you want to build pure websites first before touching mobile apps, ask the advisor in chat to switch you to the Web Path.');
  } else {
    // goal === 'mobile'
    if (devicePreference === 'android') {
      pathId = 'mobile-kotlin';
      selectionReason = 'You want to build mobile apps with an Android preference, so Kotlin and Jetpack Compose give you the cleanest official starting point.';
      clarifyingNotes.push('Prefer one codebase for both Android and iPhone later? Chat with the advisor anytime to compare Kotlin with React Native.');
    } else if (devicePreference === 'iphone') {
      pathId = 'mobile-swift';
      selectionReason = 'You want to build mobile apps with an iPhone preference, so Swift and SwiftUI are Apple’s official, beginner-friendly path.';
      clarifyingNotes.push('Swift requires Xcode on a Mac to run apps on an iPhone. If you use Windows or Linux, ask the advisor in chat about switching to React Native.');
    } else {
      pathId = 'mobile-react-native';
      selectionReason = 'Since you are not sure whether to focus on iPhone or Android yet, JavaScript and React Native let you learn once and build for both.';
    }
  }

  let startStepIndex = 0;
  if (pathId === 'web') {
    if (experience === 'html_css') {
      startStepIndex = 1; // Start at JavaScript
      selectionReason += ' Since you already know some HTML & CSS, we set JavaScript as your starting step so you don’t repeat basics you already have.';
    } else if (experience === 'more') {
      startStepIndex = 2; // Start at React
      selectionReason += ' With prior coding experience, you can jump into React and tick off earlier steps if you already feel comfortable with them.';
    } else {
      startStepIndex = 0;
    }
  } else if (pathId === 'mobile-react-native') {
    if (experience === 'more') {
      startStepIndex = 1; // Start at React Fundamentals
      selectionReason += ' Since you already have some coding experience, React Fundamentals is your recommended starting point.';
    } else {
      startStepIndex = 0;
      if (experience === 'html_css') {
        selectionReason += ' Knowing some HTML & CSS already gives you a helpful head start as you move into JavaScript logic.';
      }
    }
  } else {
    startStepIndex = experience === 'more' ? 1 : 0;
    if (experience === 'more') {
      selectionReason += ' Since you already know basic coding concepts, you can start directly with building screens and skim step 1 as needed.';
    }
  }

  if (mainChallenge === 'switching_when_hard') {
    clarifyingNotes.push('You mentioned switching languages when things get hard. That is completely normal—stick with this single path through step 2 before considering any change.');
  }

  return {
    pathId,
    startStepIndex,
    selectionReason,
    clarifyingNote: clarifyingNotes[0] ?? null,
    clarifyingNotes,
  };
}

export function estimateStepWeeks(baseHours: number, weeklyTime: WeeklyTime): number {
  const avg = WEEKLY_HOURS_MAP[weeklyTime].avgHours;
  return Math.max(1, Math.ceil(baseHours / avg));
}

export function formatCatalogForPrompt(): string {
  return Object.values(APPROVED_ROADMAPS)
    .map((path) => {
      const stepsText = path.steps
        .map((step) => {
          const resList = step.resources
            .map((r) => `  - ${r.title} (${r.provider}): ${r.url}`)
            .join('\n');
          return `Step ${step.order} [id=${step.id}, index=${step.order - 1}]: ${step.title} — ${step.reason}\n${resList}`;
        })
        .join('\n');
      return `PATH id="${path.id}" | ${path.title} (${path.category}): ${path.summary}\n${stepsText}`;
    })
    .join('\n\n');
}

export const APPROVED_PATH_IDS: readonly RoadmapPathId[] = [
  'web',
  'mobile-react-native',
  'mobile-kotlin',
  'mobile-swift',
] as const;

export const ALLOWED_URLS = new Set<string>([
  ...Object.values(APPROVED_ROADMAPS).flatMap((p) =>
    p.steps.flatMap((s) => s.resources.map((r) => r.url))
  ),
  ...MENTOR_COMMUNITIES.map((c) => c.url),
]);

export const ALL_VALID_STEP_IDS = new Set<string>(
  Object.values(APPROVED_ROADMAPS).flatMap((p) => p.steps.map((s) => s.id))
);

const VALID_EXPERIENCES = new Set<string>(['none', 'html_css', 'more']);
const VALID_GOALS = new Set<string>(['web', 'mobile', 'both']);
const VALID_MOTIVATIONS = new Set<string>(['job', 'hobby', 'school']);
const VALID_WEEKLY_TIMES = new Set<string>(['under_3', '3_to_6', '7_to_12', 'over_12']);
const VALID_DEVICES = new Set<string>(['iphone', 'android', 'unsure']);
const VALID_CHALLENGES = new Set<string>([
  'too_many_choices',
  'stuck_basics',
  'switching_when_hard',
  'unsure_next_step',
]);

export function isValidPathId(value: unknown): value is RoadmapPathId {
  return typeof value === 'string' && APPROVED_PATH_IDS.includes(value as RoadmapPathId);
}

export function isValidQuizAnswers(value: unknown): value is QuizAnswers {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.experience === 'string' &&
    VALID_EXPERIENCES.has(v.experience) &&
    typeof v.goal === 'string' &&
    VALID_GOALS.has(v.goal) &&
    typeof v.motivation === 'string' &&
    VALID_MOTIVATIONS.has(v.motivation) &&
    typeof v.weeklyTime === 'string' &&
    VALID_WEEKLY_TIMES.has(v.weeklyTime) &&
    typeof v.devicePreference === 'string' &&
    VALID_DEVICES.has(v.devicePreference) &&
    typeof v.mainChallenge === 'string' &&
    VALID_CHALLENGES.has(v.mainChallenge)
  );
}

export function sanitizeStartStepIndex(pathId: RoadmapPathId, index: unknown): number {
  const maxIndex = Math.max(0, APPROVED_ROADMAPS[pathId].steps.length - 1);
  if (typeof index !== 'number' || !Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(maxIndex, Math.trunc(index)));
}

export function sanitizeCompletedStepIds(pathId: RoadmapPathId, raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const validForPath = new Set(APPROVED_ROADMAPS[pathId].steps.map((s) => s.id));
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && validForPath.has(item) && !seen.has(item)) {
      seen.add(item);
      clean.push(item);
    }
  }
  return clean.slice(0, 20);
}

export function findResourceByTitleAndPath(
  title: string,
  preferredPathId?: RoadmapPathId
): LearningResource | null {
  if (preferredPathId && APPROVED_ROADMAPS[preferredPathId]) {
    for (const step of APPROVED_ROADMAPS[preferredPathId].steps) {
      for (const res of step.resources) {
        if (res.title === title) return res;
      }
    }
  }
  for (const path of Object.values(APPROVED_ROADMAPS)) {
    for (const step of path.steps) {
      for (const res of step.resources) {
        if (res.title === title) return res;
      }
    }
  }
  return null;
}

export function buildMismatchNote(answers: QuizAnswers, pathId: RoadmapPathId): string | null {
  const path = APPROVED_ROADMAPS[pathId];
  const notes: string[] = [];
  if (answers.goal === 'web' && path.category === 'Mobile') {
    notes.push('Learner quiz goal says Websites, while active roadmap is a Mobile path.');
  } else if (answers.goal === 'mobile' && path.category === 'Web') {
    notes.push('Learner quiz goal says Mobile apps, while active roadmap is the Web path.');
  }
  if (pathId === 'mobile-swift' && answers.devicePreference !== 'iphone') {
    notes.push('Active roadmap is Swift (iPhone), but device preference is not set to iPhone.');
  } else if (pathId === 'mobile-kotlin' && answers.devicePreference !== 'android') {
    notes.push('Active roadmap is Kotlin (Android), but device preference is not set to Android.');
  }
  return notes.length > 0 ? notes.join(' ') : null;
}

export const ESCALATION_CATEGORIES: readonly EscalationCategory[] = [
  'out_of_capabilities',
  'insufficient_information',
  'ambiguous_request',
  'conflicting_information',
  'requires_human_authorisation',
  'unsafe_or_high_stakes',
  'repeated_failure',
  'unreliable_answer',
] as const;

export const ESCALATION_STATUSES: readonly EscalationStatus[] = [
  'pending_human_review',
  'resolved',
  'dismissed',
] as const;

export const ESCALATION_CATEGORY_LABELS: Record<EscalationCategory, string> = {
  out_of_capabilities: 'Outside capabilities',
  insufficient_information: 'Insufficient information',
  ambiguous_request: 'Ambiguous request',
  conflicting_information: 'Conflicting information',
  requires_human_authorisation: 'Requires human authorisation',
  unsafe_or_high_stakes: 'Unsafe or high-stakes request',
  repeated_failure: 'Repeated error / unexpected state',
  unreliable_answer: 'Cannot answer reliably',
};

export const ESCALATION_STATUS_LABELS: Record<EscalationStatus, string> = {
  pending_human_review: 'Pending human review',
  resolved: 'Resolved',
  dismissed: 'Dismissed',
};

const VALID_ESCALATION_CATEGORY_SET = new Set<string>(ESCALATION_CATEGORIES);
const VALID_ESCALATION_STATUS_SET = new Set<string>(ESCALATION_STATUSES);

export function isValidEscalationCategory(value: unknown): value is EscalationCategory {
  return typeof value === 'string' && VALID_ESCALATION_CATEGORY_SET.has(value);
}

export function isValidEscalationStatus(value: unknown): value is EscalationStatus {
  return typeof value === 'string' && VALID_ESCALATION_STATUS_SET.has(value);
}

export function buildEscalationFingerprint(
  pathId: RoadmapPathId,
  category: EscalationCategory,
  contextSnippet: string
): string {
  const normalized = contextSnippet
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);

  // Simple deterministic FNV-1a 32-bit hash (works identically in browser & Node without extra deps)
  let hash = 0x811c9dc5;
  const seed = `${pathId}|${category}|${normalized}`;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, '0');
  return `${category}-${hex}`;
}

export const BOOTSTRAPPED_ADMIN_EMAIL = 'ajiridave642@gmail.com';

export type SupportTicketStatus =
  | 'pending_admin'
  | 'admin_replied'
  | 'resolved'
  | 'dismissed';

export type SupportMessageRole = 'learner' | 'admin' | 'system';

export const SUPPORT_TICKET_STATUS_LABELS: Record<SupportTicketStatus, string> = {
  pending_admin: 'Waiting for admin reply',
  admin_replied: 'Admin replied',
  resolved: 'Resolved by admin',
  dismissed: 'Dismissed',
};

const VALID_TICKET_STATUS_SET = new Set<string>([
  'pending_admin',
  'admin_replied',
  'resolved',
  'dismissed',
]);

const VALID_SUPPORT_ROLE_SET = new Set<string>(['learner', 'admin', 'system']);

export function isValidSupportTicketStatus(value: unknown): value is SupportTicketStatus {
  return typeof value === 'string' && VALID_TICKET_STATUS_SET.has(value);
}

export function isValidSupportMessageRole(value: unknown): value is SupportMessageRole {
  return typeof value === 'string' && VALID_SUPPORT_ROLE_SET.has(value);
}

export function isBootstrappedAdminUser(
  email: string | null | undefined,
  emailVerified: boolean | undefined
): boolean {
  return Boolean(
    emailVerified === true &&
      typeof email === 'string' &&
      email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );
}


