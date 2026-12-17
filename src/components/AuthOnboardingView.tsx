import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  BECE_SUBJECTS,
  WASSCE_CORE_SUBJECTS,
  WASSCE_PROGRAMMES,
  getElectivesForProgramme,
} from '../data/curriculum';
import { ExamType, ThemePreference } from '../types';

export const AuthOnboardingView: React.FC<{ onPreviewAsGuest?: () => void }> = ({
  onPreviewAsGuest,
}) => {
  const {
    user,
    needsOnboarding,
    signInWithGoogle,
    registerWithEmail,
    loginWithEmail,
    resetPassword,
    completeOnboarding,
    theme,
    setTheme,
  } = useAuth();

  // Auth form state
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Onboarding state
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [onbName, setOnbName] = useState(user?.displayName || '');
  const [onbSchool, setOnbSchool] = useState('');
  const [onbExam, setOnbExam] = useState<ExamType>('WASSCE');
  const [onbClass, setOnbClass] = useState('SHS 3');
  const [onbProgramme, setOnbProgramme] = useState('general-science');
  const [onbCoreSubjects, setOnbCoreSubjects] = useState<string[]>(
    WASSCE_CORE_SUBJECTS.map((s) => s.id)
  );
  const [onbElectives, setOnbElectives] = useState<string[]>([
    'wassce-physics',
    'wassce-chemistry',
    'wassce-biology',
    'wassce-elective-math',
  ]);
  const [onbBeceSubjects, setOnbBeceSubjects] = useState<string[]>(
    BECE_SUBJECTS.slice(0, 8).map((s) => s.id)
  );
  const [onbTheme, setOnbTheme] = useState<ThemePreference>(theme);

  const handleGoogleAuth = async () => {
    setAuthError(null);
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setAuthError(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);
    setBusy(true);
    try {
      if (authMode === 'login') {
        await loginWithEmail(email, password);
      } else if (authMode === 'register') {
        if (!fullName.trim()) throw new Error('Please enter your full name.');
        await registerWithEmail(email, password, fullName);
      } else {
        await resetPassword(email);
        setAuthNotice('Password reset instructions sent to your email address.');
      }
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message : 'Authentication error.';
      if (raw.includes('operation-not-allowed')) {
        setAuthError(
          'Email/Password sign-in is not yet enabled in Firebase Console. Please use Google Sign-In below or enable Email/Password provider in Firebase Authentication.'
        );
      } else {
        setAuthError(raw.replace('Firebase: ', ''));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleProgrammeChange = (progId: string) => {
    setOnbProgramme(progId);
    const electives = getElectivesForProgramme(progId);
    setOnbElectives(electives.slice(0, 4).map((e) => e.id));
  };

  const toggleItem = (list: string[], id: string, setter: (v: string[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const finishOnboarding = async () => {
    setBusy(true);
    setAuthError(null);
    try {
      await completeOnboarding({
        fullName: onbName.trim() || user?.displayName || 'ExamPilot Student',
        schoolName: onbSchool.trim(),
        examCategory: onbExam,
        educationalLevel: onbExam === 'BECE' ? 'JHS' : 'SHS',
        classLevel: onbClass,
        programmeId: onbExam === 'WASSCE' ? onbProgramme : '',
        selectedCoreSubjects: onbExam === 'WASSCE' ? onbCoreSubjects : onbBeceSubjects,
        selectedElectiveSubjects: onbExam === 'WASSCE' ? onbElectives : [],
        preferredTheme: onbTheme,
        soundEnabled: true,
        notificationsEnabled: true,
      });
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setBusy(false);
    }
  };

  // ============================================================================
  // ONBOARDING WIZARD (AFTER SIGN IN)
  // ============================================================================
  if (user && needsOnboarding) {
    const programmeElectives = getElectivesForProgramme(onbProgramme);

    return (
      <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#0B192C] flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-700/80 shadow-sm p-6 sm:p-8">
          <div className="flex items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-700/80">
            <div>
              <p className="text-xs font-semibold text-[#1261B5] dark:text-[#FFC928] tracking-wide">
                Step {step} of 3 · Student Profile Setup
              </p>
              <h1 className="mt-1 text-2xl font-bold text-[#102A43] dark:text-white">
                Personalise Your ExamPilot Workspace
              </h1>
            </div>
            <div className="text-right text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {user.email}
            </div>
          </div>

          {authError && (
            <div className="mt-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-700 dark:text-red-300">
              {authError}
            </div>
          )}

          {step === 1 && (
            <div className="mt-6 space-y-5">
              <div>
                <label className="block text-sm font-semibold text-[#102A43] dark:text-slate-100 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  value={onbName}
                  onChange={(e) => setOnbName(e.target.value)}
                  placeholder="e.g. Kwame Mensah"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-4 py-2.5 text-sm text-[#102A43] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1261B5]"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#102A43] dark:text-slate-100 mb-2">
                  Select Examination Category
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setOnbExam('BECE');
                      setOnbClass('JHS 3');
                    }}
                    className={`flex items-center gap-4 p-4 rounded-xl border text-left transition-colors ${
                      onbExam === 'BECE'
                        ? 'border-[#1261B5] bg-[#EAF3FF] dark:bg-[#1261B5]/20'
                        : 'border-slate-200 dark:border-slate-700 hover:border-[#1261B5]/60'
                    }`}
                  >
                    <img
                      src="/src/assets/images/crest_bece_jhs_1796403933879.jpg"
                      alt="BECE JHS Crest"
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-xl object-cover shrink-0 bg-[#EAF3FF]"
                    />
                    <div>
                      <div className="font-bold text-[#102A43] dark:text-white">BECE</div>
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        JHS Common Core Programme
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOnbExam('WASSCE');
                      setOnbClass('SHS 3');
                    }}
                    className={`flex items-center gap-4 p-4 rounded-xl border text-left transition-colors ${
                      onbExam === 'WASSCE'
                        ? 'border-[#1261B5] bg-[#EAF3FF] dark:bg-[#1261B5]/20'
                        : 'border-slate-200 dark:border-slate-700 hover:border-[#1261B5]/60'
                    }`}
                  >
                    <img
                      src="/src/assets/images/crest_wassce_shs_1796403934014.jpg"
                      alt="WASSCE SHS Crest"
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-xl object-cover shrink-0 bg-[#EAF3FF]"
                    />
                    <div>
                      <div className="font-bold text-[#102A43] dark:text-white">WASSCE</div>
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        SHS Core & Elective Programmes
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#102A43] dark:text-slate-100 mb-1.5">
                    Current Level ({onbExam === 'BECE' ? 'JHS' : 'SHS'})
                  </label>
                  <select
                    value={onbClass}
                    onChange={(e) => setOnbClass(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-4 py-2.5 text-sm text-[#102A43] dark:text-white"
                  >
                    {onbExam === 'BECE' ? (
                      <>
                        <option value="JHS 1">JHS 1</option>
                        <option value="JHS 2">JHS 2</option>
                        <option value="JHS 3">JHS 3 (Candidate)</option>
                      </>
                    ) : (
                      <>
                        <option value="SHS 1">SHS 1</option>
                        <option value="SHS 2">SHS 2</option>
                        <option value="SHS 3">SHS 3 (Candidate)</option>
                        <option value="NOVDEC / Private">NOVDEC / Private Candidate</option>
                      </>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#102A43] dark:text-slate-100 mb-1.5">
                    School Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={onbSchool}
                    onChange={(e) => setOnbSchool(e.target.value)}
                    placeholder="e.g. Prempeh College / Accra Academy"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-4 py-2.5 text-sm text-[#102A43] dark:text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1261B5] text-white text-sm font-semibold hover:bg-[#0F4F94] transition-colors whitespace-nowrap"
                >
                  Continue to Subjects <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="mt-6 space-y-5">
              {onbExam === 'WASSCE' ? (
                <>
                  <div>
                    <label className="block text-sm font-semibold text-[#102A43] dark:text-slate-100 mb-2">
                      SHS Programme
                    </label>
                    <select
                      value={onbProgramme}
                      onChange={(e) => handleProgrammeChange(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-4 py-2.5 text-sm text-[#102A43] dark:text-white"
                    >
                      {WASSCE_PROGRAMMES.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-[#102A43] dark:text-slate-100 mb-2">
                      Core Subjects
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {WASSCE_CORE_SUBJECTS.map((subj) => {
                        const checked = onbCoreSubjects.includes(subj.id);
                        return (
                          <button
                            key={subj.id}
                            type="button"
                            onClick={() => toggleItem(onbCoreSubjects, subj.id, setOnbCoreSubjects)}
                            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left text-sm transition-colors ${
                              checked
                                ? 'border-[#1261B5] bg-[#EAF3FF] dark:bg-[#1261B5]/25 text-[#102A43] dark:text-white font-medium'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded flex items-center justify-center border ${
                                checked
                                  ? 'bg-[#1261B5] border-[#1261B5] text-white'
                                  : 'border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" />}
                            </span>
                            <span className="truncate">{subj.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-[#102A43] dark:text-slate-100 mb-1">
                      Select Your Actual Elective Subjects
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                      Only your chosen electives will appear under My Subjects.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                      {programmeElectives.map((subj) => {
                        const checked = onbElectives.includes(subj.id);
                        return (
                          <button
                            key={subj.id}
                            type="button"
                            onClick={() => toggleItem(onbElectives, subj.id, setOnbElectives)}
                            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left text-sm transition-colors ${
                              checked
                                ? 'border-[#1261B5] bg-[#EAF3FF] dark:bg-[#1261B5]/25 text-[#102A43] dark:text-white font-medium'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded flex items-center justify-center border ${
                                checked
                                  ? 'bg-[#1261B5] border-[#1261B5] text-white'
                                  : 'border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" />}
                            </span>
                            <span className="truncate">{subj.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <div>
                  <p className="text-sm font-semibold text-[#102A43] dark:text-slate-100 mb-1">
                    Select Your BECE Subjects (GES/NaCCA Common Core)
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                    Select the subjects offered at your JHS (including Ghanaian Language or French where applicable).
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                    {BECE_SUBJECTS.map((subj) => {
                      const checked = onbBeceSubjects.includes(subj.id);
                      return (
                        <button
                          key={subj.id}
                          type="button"
                          onClick={() => toggleItem(onbBeceSubjects, subj.id, setOnbBeceSubjects)}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left text-sm transition-colors ${
                            checked
                              ? 'border-[#1261B5] bg-[#EAF3FF] dark:bg-[#1261B5]/25 text-[#102A43] dark:text-white font-medium'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center border ${
                              checked
                                ? 'bg-[#1261B5] border-[#1261B5] text-white'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" />}
                          </span>
                          <span className="truncate">{subj.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1261B5] text-white text-sm font-semibold hover:bg-[#0F4F94] transition-colors"
                >
                  Appearance & Finish <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="mt-6 space-y-6">
              <div>
                <p className="text-sm font-semibold text-[#102A43] dark:text-slate-100 mb-3">
                  Choose Your Preferred Theme
                </p>
                <div className="grid grid-cols-3 gap-3">
                  {(['light', 'dark', 'system'] as ThemePreference[]).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setOnbTheme(opt);
                        setTheme(opt);
                      }}
                      className={`p-3.5 rounded-xl border text-center capitalize text-sm font-semibold transition-colors ${
                        onbTheme === opt
                          ? 'border-[#1261B5] bg-[#EAF3FF] dark:bg-[#1261B5]/25 text-[#1261B5] dark:text-[#FFC928]'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {opt === 'system' ? 'Follow System' : `${opt} Mode`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-[#EAF3FF] dark:bg-[#0B192C] border border-blue-200/70 dark:border-slate-700 p-4 text-sm text-[#102A43] dark:text-slate-200">
                <p className="font-semibold">Ready to begin studying</p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {onbName || user.displayName || 'Student'} · {onbExam} ({onbClass})
                  {onbExam === 'WASSCE'
                    ? ` · ${WASSCE_PROGRAMMES.find((p) => p.id === onbProgramme)?.name}`
                    : ''}
                </p>
              </div>

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={finishOnboarding}
                  className="px-6 py-2.5 rounded-xl bg-[#1261B5] text-white text-sm font-semibold hover:bg-[#0F4F94] disabled:opacity-60 transition-colors"
                >
                  {busy ? 'Saving Profile...' : 'Open ExamPilot Dashboard'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ============================================================================
  // LANDING + AUTHENTICATION SCREEN
  // ============================================================================
  return (
    <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#0B192C] text-[#102A43] dark:text-slate-100">
      <header className="max-w-7xl mx-auto px-4 sm:px-8 py-5 flex items-center justify-between gap-8">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <div className="w-9 h-9 rounded-xl bg-[#1261B5] flex items-center justify-center text-[#FFC928]">
            <GraduationCap className="w-5 h-5" />
          </div>
          <span className="text-xl font-extrabold tracking-tight text-[#102A43] dark:text-white">
            ExamPilot
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
          <a href="#question-archive" className="hover:text-[#1261B5] dark:hover:text-[#FFC928] whitespace-nowrap shrink-0">
            Past Questions
          </a>
          <a href="#bece-wassce" className="hover:text-[#1261B5] dark:hover:text-[#FFC928] whitespace-nowrap shrink-0">
            BECE & WASSCE
          </a>
          <a href="#plans" className="hover:text-[#1261B5] dark:hover:text-[#FFC928] whitespace-nowrap shrink-0">
            Free & Pro
          </a>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {onPreviewAsGuest && (
            <button
              type="button"
              onClick={onPreviewAsGuest}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs sm:text-sm font-semibold text-[#102A43] dark:text-white hover:bg-white dark:hover:bg-[#102A43] transition-colors whitespace-nowrap shrink-0"
            >
              Browse Question Bank
            </button>
          )}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-8 pb-16 pt-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Hero Showcase Column */}
          <div className="lg:col-span-7 flex flex-col justify-between rounded-3xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="p-6 sm:p-10">
              <p className="text-xs font-semibold text-[#1261B5] dark:text-[#FFC928] tracking-wide">
                Your Smart Examination Companion · Ghana GES / NaCCA & WAEC Aligned
              </p>
              <h1 className="mt-3 text-3xl sm:text-5xl font-extrabold tracking-tight text-[#102A43] dark:text-white leading-tight [text-wrap:balance]">
                Master BECE & WASSCE Past Questions by Year, Subject, and Topic
              </h1>
              <p className="mt-4 text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                Practise verified past examination papers with immediate answer explanations, realistic mock timers, offline study packs, and step-by-step AI tutoring.
              </p>

              <div className="mt-6 grid grid-cols-3 gap-4 pt-6 border-t border-slate-200 dark:border-slate-700/80">
                <div>
                  <div className="text-2xl font-bold text-[#1261B5] dark:text-[#FFC928] tabular-nums">
                    2019–2025
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Year-tagged papers
                  </div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-[#102A43] dark:text-white tabular-nums">
                    BECE + 6 SHS
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Programmes & Core
                  </div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-[#102A43] dark:text-white tabular-nums">
                    5 Modes
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Topic to Full Mock
                  </div>
                </div>
              </div>
            </div>

            <div className="relative h-56 sm:h-72 bg-[#EAF3FF] dark:bg-[#0B192C]">
              <img
                src="/src/assets/images/hero_exampilot_study_1796403935201.jpg"
                alt="Ghanaian secondary students revising past examination papers together"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#102A43]/75 via-transparent to-transparent flex items-end p-6">
                <div className="text-white text-xs sm:text-sm font-medium">
                  Optimised for mobile phones & low-data connections across Ghana
                </div>
              </div>
            </div>
          </div>

          {/* Auth Card Column */}
          <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm flex flex-col justify-center">
            <div className="flex items-center justify-between gap-2 mb-6">
              <div>
                <h2 className="text-xl font-bold text-[#102A43] dark:text-white">
                  {authMode === 'login'
                    ? 'Sign in to ExamPilot'
                    : authMode === 'register'
                      ? 'Create Student Account'
                      : 'Reset Your Password'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Sync your progress, scores, and bookmarks across devices
                </p>
              </div>
            </div>

            {/* Primary Google Sign-In */}
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleAuth}
              className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] hover:bg-[#EAF3FF] dark:hover:bg-slate-800 text-sm font-semibold text-[#102A43] dark:text-white transition-colors"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              Continue with Google
            </button>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
              <span className="text-xs text-slate-400">or with email</span>
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
            </div>

            {authError && (
              <div className="mb-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
                {authError}
              </div>
            )}
            {authNotice && (
              <div className="mb-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
                {authNotice}
              </div>
            )}

            <form onSubmit={handleEmailSubmit} className="space-y-3.5">
              {authMode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold mb-1 text-slate-600 dark:text-slate-300">
                    Full Name
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Akosua Boateng"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] text-sm focus:outline-none focus:ring-2 focus:ring-[#1261B5]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold mb-1 text-slate-600 dark:text-slate-300">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@school.edu.gh"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] text-sm focus:outline-none focus:ring-2 focus:ring-[#1261B5]"
                  />
                </div>
              </div>

              {authMode !== 'reset' && (
                <div>
                  <label className="block text-xs font-semibold mb-1 text-slate-600 dark:text-slate-300">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] text-sm focus:outline-none focus:ring-2 focus:ring-[#1261B5]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 px-4 rounded-xl bg-[#1261B5] hover:bg-[#0F4F94] text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {busy
                  ? 'Please wait...'
                  : authMode === 'login'
                    ? 'Log In'
                    : authMode === 'register'
                      ? 'Create Account'
                      : 'Send Reset Link'}
              </button>
            </form>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              {authMode === 'login' ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setAuthError(null);
                    }}
                    className="font-semibold text-[#1261B5] dark:text-[#FFC928] hover:underline"
                  >
                    New student? Register
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('reset');
                      setAuthError(null);
                    }}
                    className="hover:underline"
                  >
                    Forgot password?
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError(null);
                  }}
                  className="font-semibold text-[#1261B5] dark:text-[#FFC928] hover:underline"
                >
                  Already have an account? Log In
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Lower Summary Section */}
        <section id="bece-wassce" className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6">
            <BookOpen className="w-6 h-6 text-[#1261B5] dark:text-[#FFC928]" />
            <h3 className="mt-3 text-base font-bold">Year-Tagged Question Bank</h3>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Every verified past question displays its exact exam year, paper number, subject, and curriculum topic.
            </p>
          </div>
          <div id="question-archive" className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6">
            <GraduationCap className="w-6 h-6 text-[#1261B5] dark:text-[#FFC928]" />
            <h3 className="mt-3 text-base font-bold">Core & 6 WASSCE Programmes</h3>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Shared Core Subjects alongside General Science, General Arts, Visual Arts, Home Economics, Technical, and Computing.
            </p>
          </div>
          <div id="plans" className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6">
            <ShieldCheck className="w-6 h-6 text-[#1261B5] dark:text-[#FFC928]" />
            <h3 className="mt-3 text-base font-bold">Free Online · Pro Offline + AI</h3>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Practise online free with cloud sync, or upgrade via Mobile Money for offline packs and AI step-by-step tutoring.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
};
