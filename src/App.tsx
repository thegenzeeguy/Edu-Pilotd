import React, { useState } from 'react';
import {
  BarChart3,
  Bookmark,
  BookOpen,
  CreditCard,
  Download,
  GraduationCap,
  Home,
  Settings,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthOnboardingView } from './components/AuthOnboardingView';
import { StudentDashboard } from './components/StudentDashboard';
import { QuestionLibraryExplorer, PracticeLaunchConfig } from './components/QuestionLibraryExplorer';
import { PracticeEngine } from './components/PracticeEngine';
import { ResultsAnalyticsView } from './components/ResultsAnalyticsView';
import { BookmarksView } from './components/BookmarksView';
import { OfflineDownloadsView } from './components/OfflineDownloadsView';
import { SubscriptionView } from './components/SubscriptionView';
import { SettingsView } from './components/SettingsView';
import { AdminPortalView } from './components/AdminPortalView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ALL_SUBJECTS } from './data/curriculum';
import { ExamType, PracticeSessionRecord, SubjectDefinition } from './types';

type AppTab =
  | 'dashboard'
  | 'library'
  | 'results'
  | 'bookmarks'
  | 'offline'
  | 'subscription'
  | 'settings'
  | 'admin';

const ExamPilotShell: React.FC = () => {
  const {
    user,
    authReady,
    profile,
    needsOnboarding,
    isAdmin,
    isPro,
    isOnline,
    questions,
    sessions,
    syncMessage,
  } = useAuth();

  const [guestBrowse, setGuestBrowse] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [activePractice, setActivePractice] = useState<PracticeLaunchConfig | null>(null);
  const [latestSession, setLatestSession] = useState<PracticeSessionRecord | null>(null);
  const [explorerDefaults, setExplorerDefaults] = useState<{
    examType?: ExamType;
    category?: 'Core' | 'Elective';
    programmeId?: string;
    subjectId?: string;
  }>({});

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6F9] dark:bg-[#0B192C]">
        <div className="text-sm font-semibold text-[#1261B5] dark:text-[#FFC928]">
          Loading ExamPilot...
        </div>
      </div>
    );
  }

  // Show Landing / Auth / Onboarding if not signed in (unless guest browsing Library) or onboarding incomplete
  if ((!user && !guestBrowse) || needsOnboarding) {
    return (
      <AuthOnboardingView
        onPreviewAsGuest={() => {
          setGuestBrowse(true);
          setActiveTab('library');
        }}
      />
    );
  }

  const handleOpenExplorer = (opts: {
    examType?: ExamType;
    category?: 'Core' | 'Elective';
    programmeId?: string;
    subjectId?: string;
  }) => {
    setExplorerDefaults(opts);
    setActiveTab('library');
  };

  const handleQuickPracticeSubject = (subject: SubjectDefinition) => {
    const pool = questions.filter((q) => q.subjectId === subject.id);
    if (pool.length === 0) {
      handleOpenExplorer({
        examType: subject.examType,
        category: subject.category === 'Elective' ? 'Elective' : 'Core',
        programmeId: subject.programmes?.[0],
        subjectId: subject.id,
      });
      return;
    }
    setActivePractice({
      mode: 'subject',
      examType: subject.examType,
      subject,
      years: [],
      questions: pool,
    });
  };

  const handlePracticeWeakTopic = (subjectName: string, topic: string) => {
    const subj = ALL_SUBJECTS.find((s) => s.name === subjectName) || ALL_SUBJECTS[0];
    const pool = questions.filter((q) => q.subjectName === subjectName && q.topic === topic);
    setActivePractice({
      mode: 'topic',
      examType: subj.examType,
      subject: subj,
      years: [],
      topic,
      questions: pool.length > 0 ? pool : questions.filter((q) => q.subjectName === subjectName),
    });
  };

  const navLinks: { id: AppTab; label: string }[] = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'library', label: 'Past Questions' },
    { id: 'results', label: 'Analytics' },
    { id: 'bookmarks', label: 'Bookmarks' },
    { id: 'offline', label: 'Offline' },
  ];

  return (
    <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#0B192C] text-[#102A43] dark:text-slate-100 pb-20 md:pb-10">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#102A43]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Title */}
          <button
            type="button"
            onClick={() => {
              setActivePractice(null);
              setActiveTab('dashboard');
            }}
            className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-[#102A43] dark:text-white whitespace-nowrap shrink-0"
          >
            <span className="w-7 h-7 rounded-lg bg-[#1261B5] text-[#FFC928] flex items-center justify-center">
              <GraduationCap className="w-4 h-4" />
            </span>
            <span>ExamPilot</span>
          </button>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            {navLinks.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => {
                  setActivePractice(null);
                  setActiveTab(link.id);
                }}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeTab === link.id && !activePractice
                    ? 'border-[#1261B5] dark:border-[#FFC928] text-[#1261B5] dark:text-[#FFC928] font-bold'
                    : 'border-transparent hover:text-[#102A43] dark:hover:text-white'
                }`}
              >
                {link.label}
              </button>
            ))}
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setActivePractice(null);
                  setActiveTab('admin');
                }}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeTab === 'admin' && !activePractice
                    ? 'border-[#1261B5] dark:border-[#FFC928] text-[#1261B5] dark:text-[#FFC928] font-bold'
                    : 'border-transparent hover:text-[#102A43] dark:hover:text-white'
                }`}
              >
                Admin
              </button>
            )}
          </nav>

          {/* Zone 3: Primary Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton />
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setActivePractice(null);
                  setActiveTab('subscription');
                }}
                className="px-3.5 py-1.5 rounded-xl bg-[#FFC928] hover:bg-[#f2bd1e] text-[#102A43] text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
              >
                {isPro ? 'Pro Active' : 'Upgrade Pro'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setGuestBrowse(false)}
                className="px-4 py-1.5 rounded-xl bg-[#1261B5] text-white text-xs font-bold whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Secondary Sub-Bar for Settings / Admin on desktop & quick status */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          {!isOnline && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-600 dark:text-amber-400">
              <WifiOff className="w-3.5 h-3.5" /> Offline Mode — Using saved local packs
            </span>
          )}
          {syncMessage && (
            <span className="font-semibold text-emerald-700 dark:text-emerald-300">
              {syncMessage}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setActivePractice(null);
                setActiveTab('admin');
              }}
              className="md:hidden inline-flex items-center gap-1 text-xs font-bold text-[#1261B5] dark:text-[#FFC928]"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Admin
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setActivePractice(null);
              setActiveTab('subscription');
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#1261B5]"
          >
            <CreditCard className="w-3.5 h-3.5" /> Plans
          </button>
          <button
            type="button"
            onClick={() => {
              setActivePractice(null);
              setActiveTab('settings');
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#1261B5]"
          >
            <Settings className="w-3.5 h-3.5" /> Settings
          </button>
        </div>
      </div>

      {/* Main Content Canvas */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5">
        {activePractice ? (
          <PracticeEngine
            config={activePractice}
            onExit={() => setActivePractice(null)}
            onComplete={(sess) => {
              setLatestSession(sess);
              setActivePractice(null);
              setActiveTab('results');
            }}
            onRequestUpgrade={() => {
              setActivePractice(null);
              setActiveTab('subscription');
            }}
          />
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <StudentDashboard
                onOpenExplorer={handleOpenExplorer}
                onQuickPracticeSubject={handleQuickPracticeSubject}
                onNavigateTab={(t) => setActiveTab(t)}
              />
            )}

            {activeTab === 'library' && (
              <QuestionLibraryExplorer
                questions={questions}
                initialExam={explorerDefaults.examType || profile?.examCategory || 'WASSCE'}
                initialCategory={explorerDefaults.category || 'Elective'}
                initialProgrammeId={explorerDefaults.programmeId || profile?.programmeId || 'general-science'}
                initialSubjectId={explorerDefaults.subjectId || 'wassce-physics'}
                isPro={isPro}
                onStartPractice={(cfg) => setActivePractice(cfg)}
                onDownloadPack={() => setActiveTab('offline')}
              />
            )}

            {activeTab === 'results' && (
              <ResultsAnalyticsView
                latestSession={latestSession}
                sessions={sessions}
                isPro={isPro}
                onPracticeWeakTopic={handlePracticeWeakTopic}
                onRequestUpgrade={() => setActiveTab('subscription')}
                onClearLatest={() => setLatestSession(null)}
              />
            )}

            {activeTab === 'bookmarks' && (
              <BookmarksView onStartPractice={(cfg) => setActivePractice(cfg)} />
            )}

            {activeTab === 'offline' && (
              <OfflineDownloadsView
                onStartPractice={(cfg) => setActivePractice(cfg)}
                onRequestUpgrade={() => setActiveTab('subscription')}
              />
            )}

            {activeTab === 'subscription' && <SubscriptionView />}

            {activeTab === 'settings' && (
              <SettingsView onNavigateTab={(t) => setActiveTab(t)} />
            )}

            {activeTab === 'admin' && <AdminPortalView />}
          </>
        )}
      </main>

      {/* Mobile Bottom Thumb-Zone Navigation (Combined sticky height well within 15% mobile cap) */}
      {!activePractice && (
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 dark:bg-[#102A43]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center"
        >
          {(
            [
              { id: 'dashboard', label: 'Home', icon: Home },
              { id: 'library', label: 'Library', icon: BookOpen },
              { id: 'results', label: 'Stats', icon: BarChart3 },
              { id: 'bookmarks', label: 'Saved', icon: Bookmark },
              { id: 'offline', label: 'Offline', icon: Download },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex flex-col items-center justify-center h-full text-[10px] font-semibold ${
                  active
                    ? 'text-[#1261B5] dark:text-[#FFC928]'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="mt-0.5">{label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ExamPilotShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
