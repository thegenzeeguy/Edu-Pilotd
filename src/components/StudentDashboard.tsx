import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  ChevronLeft,
  Compass,
  GraduationCap,
  Layers,
  Play,
  Target,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  ALL_SUBJECTS,
  BECE_SUBJECTS,
  WASSCE_CORE_SUBJECTS,
  WASSCE_PROGRAMMES,
  getElectivesForProgramme,
  getSubjectById,
} from '../data/curriculum';
import { ExamType, SubjectDefinition } from '../types';

interface Props {
  onOpenExplorer: (opts: {
    examType: ExamType;
    category?: 'Core' | 'Elective';
    programmeId?: string;
    subjectId?: string;
  }) => void;
  onQuickPracticeSubject: (subject: SubjectDefinition) => void;
  onNavigateTab: (tab: 'bookmarks' | 'results' | 'subscription' | 'settings') => void;
}

export const StudentDashboard: React.FC<Props> = ({
  onOpenExplorer,
  onQuickPracticeSubject,
  onNavigateTab,
}) => {
  const { user, profile, isPro, sessions, bookmarks, questions } = useAuth();
  const activeExam: ExamType = profile?.examCategory || 'WASSCE';

  // WASSCE strict 2-category drilldown: null (shows Core & Elective buttons only) | 'core' | 'elective'
  const [wassceView, setWassceView] = useState<'root' | 'core' | 'elective'>('root');
  const [selectedProgrammeId, setSelectedProgrammeId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const totalAnswered = sessions.reduce((sum, s) => sum + s.totalQuestions, 0);
    const totalCorrect = sessions.reduce((sum, s) => sum + s.correctCount, 0);
    const accuracy = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;

    const topicTotals: Record<string, { subject: string; correct: number; total: number }> = {};
    for (const sess of sessions) {
      if (sess.topicBreakdown) {
        for (const [topic, val] of Object.entries(sess.topicBreakdown)) {
          const k = `${sess.subjectName}::${topic}`;
          if (!topicTotals[k]) topicTotals[k] = { subject: sess.subjectName, correct: 0, total: 0 };
          topicTotals[k].correct += val.correct;
          topicTotals[k].total += val.total;
        }
      }
    }
    const weakTopics = Object.entries(topicTotals)
      .map(([k, v]) => {
        const [, topic] = k.split('::');
        return { subject: v.subject, topic, pct: v.total > 0 ? Math.round((v.correct / v.total) * 100) : 0 };
      })
      .sort((a, b) => a.pct - b.pct);

    return { totalAnswered, accuracy, weakTopics };
  }, [sessions]);

  const mySubjects: SubjectDefinition[] = useMemo(() => {
    const ids = new Set<string>([
      ...(profile?.selectedCoreSubjects || []),
      ...(profile?.selectedElectiveSubjects || []),
    ]);
    if (ids.size === 0) {
      return activeExam === 'BECE'
        ? BECE_SUBJECTS.slice(0, 6)
        : [...WASSCE_CORE_SUBJECTS, ...getElectivesForProgramme(profile?.programmeId || 'general-science').slice(0, 4)];
    }
    return Array.from(ids)
      .map((id) => getSubjectById(id))
      .filter((s): s is SubjectDefinition => Boolean(s));
  }, [profile, activeExam]);

  const latestSession = sessions[0];
  const continueSubject =
    (latestSession && getSubjectById(latestSession.subjectId)) ||
    mySubjects[0] ||
    ALL_SUBJECTS[0];

  const programmeName =
    activeExam === 'WASSCE'
      ? WASSCE_PROGRAMMES.find((p) => p.id === profile?.programmeId)?.name || 'General Science'
      : 'Common Core Programme';

  const displayName = profile?.fullName || user?.displayName || 'ExamPilot Candidate';
  const initials = displayName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const questionCountForSubject = (subjId: string) =>
    questions.filter((q) => q.subjectId === subjId).length;

  return (
    <div className="space-y-6">
      {/* Welcome & Student Snapshot */}
      <section className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            {profile?.photoUrl || user?.photoURL ? (
              <img
                src={profile?.photoUrl || user?.photoURL || ''}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-[#1261B5] text-[#FFC928] flex items-center justify-center font-extrabold text-lg shrink-0">
                {initials}
              </div>
            )}
            <div>
              <p className="text-xs font-semibold text-[#1261B5] dark:text-[#FFC928]">
                Welcome back · {activeExam} ({profile?.educationalLevel || (activeExam === 'BECE' ? 'JHS' : 'SHS')}) · {programmeName}
              </p>
              <h1 className="mt-0.5 text-2xl font-extrabold text-[#102A43] dark:text-white">
                {displayName}
              </h1>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {profile?.schoolName ? `${profile.schoolName} · ` : ''}
                {profile?.classLevel || (activeExam === 'BECE' ? 'JHS 3' : 'SHS 3')} ·{' '}
                <button
                  type="button"
                  onClick={() => onNavigateTab('subscription')}
                  className="font-bold text-[#1261B5] dark:text-[#FFC928] hover:underline"
                >
                  {isPro ? 'ExamPilot Pro' : 'Free Plan (Upgrade to Pro)'}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onQuickPracticeSubject(continueSubject)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1261B5] hover:bg-[#0F4F94] text-white text-sm font-bold transition-colors whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              Continue Learning: {continueSubject.name}
            </button>
          </div>
        </div>

        {/* KPI Row */}
        <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-700/80 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl bg-[#F4F6F9] dark:bg-[#0B192C] p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Questions Answered</div>
            <div className="mt-1 text-2xl font-extrabold text-[#102A43] dark:text-white tabular-nums">
              {stats.totalAnswered}
            </div>
          </div>
          <div className="rounded-xl bg-[#EAF3FF] dark:bg-[#0B192C] p-4">
            <div className="text-xs text-slate-600 dark:text-slate-400">Overall Accuracy</div>
            <div className="mt-1 text-2xl font-extrabold text-[#1261B5] dark:text-[#FFC928] tabular-nums">
              {stats.accuracy}%
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('bookmarks')}
            className="rounded-xl bg-[#F4F6F9] dark:bg-[#0B192C] p-4 text-left hover:ring-1 hover:ring-[#1261B5] transition-all"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Bookmark className="w-3.5 h-3.5" /> Bookmarked Questions
            </div>
            <div className="mt-1 text-2xl font-extrabold text-[#102A43] dark:text-white tabular-nums">
              {bookmarks.length}
            </div>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('results')}
            className="rounded-xl bg-[#F4F6F9] dark:bg-[#0B192C] p-4 text-left hover:ring-1 hover:ring-[#1261B5] transition-all"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Target className="w-3.5 h-3.5" /> Weak Topics Flagged
            </div>
            <div className="mt-1 text-2xl font-extrabold text-[#102A43] dark:text-white tabular-nums">
              {stats.weakTopics.filter((t) => t.pct < 75).length}
            </div>
          </button>
        </div>
      </section>

      {/* EXAMINATION NAVIGATION: WASSCE (STRICTLY 2 CATEGORIES) OR BECE (DIRECT SUBJECTS) */}
      <section className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
        {activeExam === 'WASSCE' ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <p className="text-xs font-semibold text-[#1261B5] dark:text-[#FFC928]">
                  WASSCE Curriculum Navigation
                </p>
                <h2 className="mt-0.5 text-xl font-bold text-[#102A43] dark:text-white">
                  {wassceView === 'root'
                    ? 'Select Subject Category'
                    : wassceView === 'core'
                      ? 'WASSCE Core Subjects (Shared Across Programmes)'
                      : selectedProgrammeId
                        ? `${WASSCE_PROGRAMMES.find((p) => p.id === selectedProgrammeId)?.name} Electives`
                        : 'WASSCE Elective Programmes'}
                </h2>
              </div>

              {wassceView !== 'root' && (
                <button
                  type="button"
                  onClick={() => {
                    if (selectedProgrammeId) {
                      setSelectedProgrammeId(null);
                    } else {
                      setWassceView('root');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold"
                >
                  <ChevronLeft className="w-4 h-4" />
                  {selectedProgrammeId ? 'All Programmes' : 'Back to Categories'}
                </button>
              )}
            </div>

            {/* STRICT TWO MAIN BUTTONS ONLY ON WASSCE ROOT */}
            {wassceView === 'root' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <button
                  type="button"
                  onClick={() => setWassceView('core')}
                  className="group rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#EAF3FF]/60 dark:bg-[#0B192C] hover:border-[#1261B5] p-6 text-left transition-all flex items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-[#1261B5] text-white flex items-center justify-center shrink-0">
                      <BookOpen className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="text-lg font-extrabold text-[#102A43] dark:text-white">
                        CORE SUBJECTS
                      </div>
                      <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                        English Language, Core Mathematics, Integrated Science, and Social Studies.
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-5 h-5 text-[#1261B5] dark:text-[#FFC928] shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setWassceView('elective')}
                  className="group rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#FFC928]/15 dark:bg-[#0B192C] hover:border-[#1261B5] p-6 text-left transition-all flex items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-[#FFC928] text-[#102A43] flex items-center justify-center shrink-0">
                      <Layers className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="text-lg font-extrabold text-[#102A43] dark:text-white">
                        ELECTIVE SUBJECTS
                      </div>
                      <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                        Browse the 6 SHS programmes: General Science, General Arts, Visual Arts, Home Economics, Technical, and Computing.
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-5 h-5 text-[#1261B5] dark:text-[#FFC928] shrink-0" />
                </button>
              </div>
            )}

            {/* CORE SUBJECTS LIBRARY */}
            {wassceView === 'core' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {WASSCE_CORE_SUBJECTS.map((subj) => (
                  <button
                    key={subj.id}
                    type="button"
                    onClick={() =>
                      onOpenExplorer({
                        examType: 'WASSCE',
                        category: 'Core',
                        subjectId: subj.id,
                      })
                    }
                    className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 text-left hover:border-[#1261B5] transition-colors flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="text-base font-bold text-[#102A43] dark:text-white">
                        {subj.name}
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {subj.topics.length} syllabus topics · {questionCountForSubject(subj.id)} questions
                      </p>
                    </div>
                    <span className="text-xs font-bold text-[#1261B5] dark:text-[#FFC928]">
                      Open Subject Archive →
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* ELECTIVE PROGRAMMES (6 PROGRAMMES) */}
            {wassceView === 'elective' && !selectedProgrammeId && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {WASSCE_PROGRAMMES.map((prog) => (
                  <button
                    key={prog.id}
                    type="button"
                    onClick={() => setSelectedProgrammeId(prog.id)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 p-5 text-left hover:border-[#1261B5] transition-colors flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="text-base font-bold text-[#102A43] dark:text-white flex items-center gap-2">
                        <Compass className="w-4 h-4 text-[#1261B5] dark:text-[#FFC928]" />
                        {prog.name}
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        {prog.description}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-[#1261B5] dark:text-[#FFC928]">
                      View {prog.electiveSubjectIds.length} Electives →
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* SELECTED PROGRAMME ELECTIVE SUBJECTS */}
            {wassceView === 'elective' && selectedProgrammeId && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {getElectivesForProgramme(selectedProgrammeId).map((subj) => (
                  <button
                    key={subj.id}
                    type="button"
                    onClick={() =>
                      onOpenExplorer({
                        examType: 'WASSCE',
                        category: 'Elective',
                        programmeId: selectedProgrammeId,
                        subjectId: subj.id,
                      })
                    }
                    className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 text-left hover:border-[#1261B5] transition-colors flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="text-base font-bold text-[#102A43] dark:text-white">
                        {subj.name}
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {subj.topics.length} topics · {questionCountForSubject(subj.id)} questions
                      </p>
                    </div>
                    <span className="text-xs font-bold text-[#1261B5] dark:text-[#FFC928]">
                      Select Topic & Year →
                    </span>
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          /* BECE DIRECT COMMON CORE PROGRAMME LIBRARY */
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <p className="text-xs font-semibold text-[#1261B5] dark:text-[#FFC928]">
                  GES / NaCCA Common Core Programme
                </p>
                <h2 className="mt-0.5 text-xl font-bold text-[#102A43] dark:text-white">
                  BECE Subject Library
                </h2>
              </div>
              <GraduationCap className="w-5 h-5 text-[#1261B5] dark:text-[#FFC928]" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {BECE_SUBJECTS.map((subj) => (
                <button
                  key={subj.id}
                  type="button"
                  onClick={() =>
                    onOpenExplorer({
                      examType: 'BECE',
                      subjectId: subj.id,
                    })
                  }
                  className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 text-left hover:border-[#1261B5] transition-colors flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="text-base font-bold text-[#102A43] dark:text-white">
                      {subj.name}
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {subj.topics.length} topics · {questionCountForSubject(subj.id)} questions
                    </p>
                  </div>
                  <span className="text-xs font-bold text-[#1261B5] dark:text-[#FFC928]">
                    Select Topic & Year →
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      {/* MY SUBJECTS & RECOMMENDED REVISION */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-lg font-bold text-[#102A43] dark:text-white">My Subjects</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Your personalised Core and Elective subjects
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('settings')}
              className="text-xs font-bold text-[#1261B5] dark:text-[#FFC928] hover:underline"
            >
              Update My Subjects
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {mySubjects.map((subj) => (
              <div
                key={subj.id}
                className="rounded-xl border border-slate-200 dark:border-slate-700/80 p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#102A43] dark:text-white truncate">
                    {subj.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {subj.category} · {questionCountForSubject(subj.id)} questions
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onOpenExplorer({
                      examType: subj.examType,
                      category: subj.category === 'Elective' ? 'Elective' : 'Core',
                      programmeId: subj.programmes?.[0],
                      subjectId: subj.id,
                    })
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#EAF3FF] dark:bg-[#0B192C] text-[#1261B5] dark:text-[#FFC928] text-xs font-bold whitespace-nowrap"
                >
                  Practise
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
          <h3 className="text-lg font-bold text-[#102A43] dark:text-white">
            Recommended Revision
          </h3>
          {stats.weakTopics.length > 0 ? (
            <div className="space-y-2.5">
              {stats.weakTopics.slice(0, 3).map((t) => (
                <div
                  key={`${t.subject}-${t.topic}`}
                  className="rounded-xl bg-[#F4F6F9] dark:bg-[#0B192C] p-3 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-bold text-[#102A43] dark:text-white">
                      {t.topic}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t.subject}
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#1261B5] dark:text-[#FFC928] tabular-nums">
                    {t.pct}%
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Complete your first past paper session to identify weak topics and receive tailored Ghanaian curriculum revision suggestions.
            </p>
          )}
          <button
            type="button"
            onClick={() => onNavigateTab('results')}
            className="w-full py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold hover:border-[#1261B5]"
          >
            View Performance Report
          </button>
        </section>
      </div>
    </div>
  );
};
