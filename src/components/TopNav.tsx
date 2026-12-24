import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import type { AppScreen } from '../lib/types';

interface TopNavProps {
  currentScreen: AppScreen;
  hasRoadmap: boolean;
  userDisplayName: string | null;
  isAdmin: boolean;
  onNavigate: (screen: AppScreen) => void;
}

export function TopNav({
  currentScreen,
  hasRoadmap,
  userDisplayName,
  isAdmin,
  onNavigate,
}: TopNavProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{ id: AppScreen; label: string }> = [
    { id: 'welcome', label: 'Welcome' },
    { id: 'quiz', label: 'Quiz' },
    { id: 'roadmap', label: 'Roadmap' },
    { id: 'chat', label: 'Advisor' },
    ...(isAdmin ? [{ id: 'admin' as AppScreen, label: 'Admin' }] : []),
  ];

  const handleNav = (screen: AppScreen) => {
    setMobileMenuOpen(false);
    onNavigate(screen);
  };

  const primaryLabel = userDisplayName ? 'Account' : 'Save progress';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleNav('welcome')}
          className="font-display text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer hover:text-sky-700 transition-colors"
        >
          CodePath Guide
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive = currentScreen === item.id;
            const disabled = !hasRoadmap && (item.id === 'roadmap' || item.id === 'chat');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(disabled ? 'quiz' : item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-slate-900'
                    : disabled
                      ? 'text-slate-400 hover:text-slate-600'
                      : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-sky-700"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('save')}
            className={`hidden md:inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              currentScreen === 'save'
                ? 'bg-slate-900 text-white'
                : 'bg-sky-700 text-white hover:bg-sky-800'
            }`}
          >
            {primaryLabel}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1"
        >
          {navItems.map((item) => {
            const isActive = currentScreen === item.id;
            const disabled = !hasRoadmap && (item.id === 'roadmap' || item.id === 'chat');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(disabled ? 'quiz' : item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => handleNav('save')}
            className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium bg-sky-700 text-white hover:bg-sky-800 transition-colors mt-2 cursor-pointer"
          >
            {primaryLabel}
          </button>
        </nav>
      )}
    </header>
  );
}
