import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Clock,
  Download,
  FileText,
  Filter,
  Play,
  Shuffle,
  SlidersHorizontal,
} from 'lucide-react';
import {
  AVAILABLE_EXAM_YEARS,
  BECE_SUBJECTS,
  WASSCE_CORE_SUBJECTS,
  WASSCE_PROGRAMMES,
  getElectivesForProgramme,
  getSubjectById,
} from '../data/curriculum';
import { ExamType, PracticeMode, QuestionRecord, SubjectDefinition } from '../types';

export interface PracticeLaunchConfig {
  mode: PracticeMode;
  examType: ExamType;
  programme?: string;
  subject: SubjectDefinition;
  years: number[]; // empty means all years
  topic?: string;
  paperFilter?: string;
  questions: QuestionRecord[];
  durationMinutes?: number;
  isOfflineSession?: boolean;
}

interface Props {
  questions: QuestionRecord[];
  initialExam?: ExamType;
  initialCategory?: 'Core' | 'Elective';
  initialProgrammeId?: string;
  initialSubjectId?: string;
  isPro: boolean;
  onStartPractice: (config: PracticeLaunchConfig) => void;
  onDownloadPack?: (subject: SubjectDefinition, year: number | 'all', topic?: string) => void;
}

export const QuestionLibraryExplorer: React.FC<Props> = ({
  questions,
  initialExam = 'WASSCE',
  initialCategory = 'Elective',
  initialProgrammeId = 'general-science',
  initialSubjectId = 'wassce-physics',
  isPro,
  onStartPractice,
  onDownloadPack,
}) => {
  const [examType, setExamType] = useState<ExamType>(initialExam);
  const [wassceCategory, setWassceCategory] = useState<'Core' | 'Elective'>(initialCategory);
  const [programmeId, setProgrammeId] = useState<string>(initialProgrammeId);
  const [subjectId, setSubjectId] = useState<string>(initialSubjectId);
  const [selectedYears, setSelectedYears] = useState<number[]>([2023]);
  const [allYearsMode, setAllYearsMode] = useState<boolean>(false);
  const [selectedTopic, setSelectedTopic] = useState<string>('All');
  const [selectedPaper, setSelectedPaper] = useState<string>('All');
  const [multiYearOpen, setMultiYearOpen] = useState(false);

  const availableSubjects = useMemo(() => {
    if (examType === 'BECE') return BECE_SUBJECTS;
    if (wassceCategory === 'Core') return WASSCE_CORE_SUBJECTS;
    return getElectivesForProgramme(programmeId);
  }, [examType, wassceCategory, programmeId]);

  const activeSubject = useMemo(() => {
    return (
      availableSubjects.find((s) => s.id === subjectId) ||
      availableSubjects[0] ||
      getSubjectById('wassce-physics')!
    );
  }, [availableSubjects, subjectId]);

  const handleExamSwitch = (nextExam: ExamType) => {
    setExamType(nextExam);
    setSelectedTopic('All');
    setSelectedPaper('All');
    if (nextExam === 'BECE') {
      setSubjectId(BECE_SUBJECTS[1].id); // Mathematics
    } else {
      setSubjectId(
        wassceCategory === 'Core' ? WASSCE_CORE_SUBJECTS[1].id : getElectivesForProgramme(programmeId)[0]?.id || 'wassce-physics'
      );
    }
  };

  const handleCategorySwitch = (cat: 'Core' | 'Elective') => {
    setWassceCategory(cat);
    setSelectedTopic('All');
    setSelectedPaper('All');
    if (cat === 'Core') {
      setSubjectId(WASSCE_CORE_SUBJECTS[0].id);
    } else {
      const firstElective = getElectivesForProgramme(programmeId)[0];
      if (firstElective) setSubjectId(firstElective.id);
    }
  };

  const handleProgrammeSwitch = (progId: string) => {
    setProgrammeId(progId);
    setSelectedTopic('All');
    setSelectedPaper('All');
    const first = getElectivesForProgramme(progId)[0];
    if (first) setSubjectId(first.id);
  };

  const toggleYear = (y: number) => {
    setAllYearsMode(false);
    setSelectedYears((prev) =>
      prev.includes(y) ? (prev.length > 1 ? prev.filter((item) => item !== y) : prev) : [...prev, y].sort((a, b) => b - a)
    );
  };

  // Questions matching subject
  const subjectQuestions = useMemo(() => {
    return questions.filter((q) => q.subjectId === activeSubject.id);
  }, [questions, activeSubject.id]);

  // Filtered questions matching current cascading filters
  const filteredQuestions = useMemo(() => {
    return subjectQuestions
      .filter((q) => {
        if (!allYearsMode && selectedYears.length > 0 && !selectedYears.includes(q.year)) {
          return false;
        }
        if (selectedTopic !== 'All' && q.topic !== selectedTopic) {
          return false;
        }
        if (selectedPaper !== 'All' && q.paper !== selectedPaper) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.year - a.year || a.paper.localeCompare(b.paper) || a.questionNumber - b.questionNumber);
  }, [subjectQuestions, allYearsMode, selectedYears, selectedTopic, selectedPaper]);

  // Year archive counts
  const yearCounts = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const y of AVAILABLE_EXAM_YEARS) counts[y] = 0;
    for (const q of subjectQuestions) {
      counts[q.year] = (counts[q.year] || 0) + 1;
    }
    return counts;
  }, [subjectQuestions]);

  const activeProgrammeName =
    examType === 'WASSCE' && wassceCategory === 'Elective'
      ? WASSCE_PROGRAMMES.find((p) => p.id === programmeId)?.name
      : undefined;

  const launchMode = (mode: PracticeMode, overrideYears?: number[], overridePaper?: string, overrideTopic?: string) => {
    const useYears = overrideYears ?? (allYearsMode ? [] : selectedYears);
    const useTopic = overrideTopic ?? selectedTopic;
    const usePaper = overridePaper ?? selectedPaper;

    let pool = subjectQuestions.filter((q) => {
      if (useYears.length > 0 && !useYears.includes(q.year)) return false;
      if (useTopic && useTopic !== 'All' && q.topic !== useTopic) return false;
      if (usePaper && usePaper !== 'All' && q.paper !== usePaper) return false;
      return true;
    });

    if (mode === 'random') {
      pool = [...(pool.length > 0 ? pool : subjectQuestions)].sort(() => Math.random() - 0.5);
    } else if (mode === 'full_paper' || mode === 'year') {
      pool = [...pool].sort((a, b) => a.paper.localeCompare(b.paper) || a.questionNumber - b.questionNumber);
    } else if (mode === 'subject' && pool.length === 0) {
      pool = [...subjectQuestions];
    }

    if (pool.length === 0) {
      pool = [...subjectQuestions];
    }

    const durationMinutes =
      mode === 'mock' || mode === 'full_paper'
        ? usePaper === 'Paper 2'
          ? activeSubject.paper2Minutes
          : activeSubject.paper1Minutes
        : undefined;

    onStartPractice({
      mode,
      examType,
      programme: activeProgrammeName,
      subject: activeSubject,
      years: useYears,
      topic: useTopic !== 'All' ? useTopic : undefined,
      paperFilter: usePaper !== 'All' ? usePaper : undefined,
      questions: pool,
      durationMinutes,
    });
  };

  const yearLabel = allYearsMode
    ? 'All Years'
    : selectedYears.length === 1
      ? String(selectedYears[0])
      : `${selectedYears.length} Years (${selectedYears.join(', ')})`;

  return (
    <div className="space-y-6">
      {/* PRIMARY QUESTION FINDER CARD */}
      <section className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-5 sm:p-7 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-700/80">
          <div>
            <p className="text-xs font-semibold text-[#1261B5] dark:text-[#FFC928] tracking-wide">
              ExamPilot Question Library
            </p>
            <h2 className="mt-1 text-xl sm:text-2xl font-bold text-[#102A43] dark:text-white">
              Find Past Questions
            </h2>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            <span>{filteredQuestions.length} matching question{filteredQuestions.length === 1 ? '' : 's'}</span>
            <span aria-hidden="true">·</span>
            <span>{subjectQuestions.length} total in {activeSubject.name}</span>
          </div>
        </div>

        {/* Cascading Filter Grid */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* 1. Examination */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
              Examination
            </label>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F4F6F9] dark:bg-[#0B192C]">
              {(['BECE', 'WASSCE'] as ExamType[]).map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => handleExamSwitch(ex)}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    examType === ex
                      ? 'bg-[#1261B5] text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#102A43] dark:hover:text-white'
                  }`}
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Category (WASSCE strictly Core vs Elective) */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
              Category
            </label>
            {examType === 'WASSCE' ? (
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F4F6F9] dark:bg-[#0B192C]">
                {(['Core', 'Elective'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategorySwitch(cat)}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                      wassceCategory === cat
                        ? 'bg-[#1261B5] text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-[#102A43] dark:hover:text-white'
                    }`}
                  >
                    {cat} Subjects
                  </button>
                ))}
              </div>
            ) : (
              <div className="py-2.5 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F9] dark:bg-[#0B192C] text-xs font-semibold text-[#102A43] dark:text-slate-200">
                GES / NaCCA Common Core Programme
              </div>
            )}
          </div>

          {/* 3. Programme (Only for WASSCE Elective) */}
          {examType === 'WASSCE' && wassceCategory === 'Elective' ? (
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Programme
              </label>
              <select
                value={programmeId}
                onChange={(e) => handleProgrammeSwitch(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3.5 py-2.5 text-sm font-medium text-[#102A43] dark:text-white"
              >
                {WASSCE_PROGRAMMES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Paper Type
              </label>
              <select
                value={selectedPaper}
                onChange={(e) => setSelectedPaper(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3.5 py-2.5 text-sm font-medium text-[#102A43] dark:text-white"
              >
                <option value="All">All Papers (Paper 1 & 2)</option>
                <option value="Paper 1">Paper 1 (Objective)</option>
                <option value="Paper 2">Paper 2 (Structured / Essay)</option>
              </select>
            </div>
          )}

          {/* 4. Subject */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
              Subject
            </label>
            <select
              value={activeSubject.id}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setSelectedTopic('All');
              }}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3.5 py-2.5 text-sm font-medium text-[#102A43] dark:text-white"
            >
              {availableSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* 5. Examination Year (Single, Multi-Year, or All Years) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Examination Year
              </label>
              <button
                type="button"
                onClick={() => setMultiYearOpen(!multiYearOpen)}
                className="text-[11px] font-semibold text-[#1261B5] dark:text-[#FFC928] hover:underline"
              >
                {multiYearOpen ? 'Simple select' : 'Select multiple years'}
              </button>
            </div>

            {!multiYearOpen ? (
              <select
                value={allYearsMode ? 'all' : String(selectedYears[0] ?? 2023)}
                onChange={(e) => {
                  if (e.target.value === 'all') {
                    setAllYearsMode(true);
                  } else {
                    setAllYearsMode(false);
                    setSelectedYears([Number(e.target.value)]);
                  }
                }}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3.5 py-2.5 text-sm font-medium text-[#102A43] dark:text-white tabular-nums"
              >
                <option value="all">All Available Years</option>
                {AVAILABLE_EXAM_YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y} ({yearCounts[y] || 0} questions)
                  </option>
                ))}
              </select>
            ) : (
              <div className="flex flex-wrap gap-1.5 p-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C]">
                <button
                  type="button"
                  onClick={() => setAllYearsMode(true)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                    allYearsMode
                      ? 'bg-[#1261B5] text-white'
                      : 'bg-[#F4F6F9] dark:bg-[#102A43] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  All
                </button>
                {AVAILABLE_EXAM_YEARS.map((y) => {
                  const active = !allYearsMode && selectedYears.includes(y);
                  return (
                    <button
                      key={y}
                      type="button"
                      onClick={() => toggleYear(y)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums ${
                        active
                          ? 'bg-[#1261B5] text-white'
                          : 'bg-[#F4F6F9] dark:bg-[#102A43] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {y}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 6. Topic */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
              Topic
            </label>
            <select
              value={selectedTopic}
              onChange={(e) => setSelectedTopic(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3.5 py-2.5 text-sm font-medium text-[#102A43] dark:text-white"
            >
              <option value="All">All Topics</option>
              {activeSubject.topics.map((t) => (
                <option key={t.id} value={t.name}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Primary CTA & Practice Mode Launchers */}
        <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-700/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#102A43] dark:text-slate-100">
            <Filter className="w-4 h-4 text-[#1261B5] dark:text-[#FFC928]" />
            <span>{yearLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{activeSubject.name}</span>
            <span aria-hidden="true">·</span>
            <span>{selectedTopic === 'All' ? 'All Topics' : selectedTopic}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={subjectQuestions.length === 0}
              onClick={() => launchMode(selectedTopic !== 'All' ? 'topic' : allYearsMode ? 'subject' : 'year')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1261B5] hover:bg-[#0F4F94] text-white text-sm font-bold transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-current" />
              Start Practice
            </button>

            <button
              type="button"
              disabled={subjectQuestions.length === 0}
              onClick={() => launchMode('random')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] hover:bg-[#EAF3FF] dark:hover:bg-slate-800 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Shuffle className="w-4 h-4 text-[#1261B5] dark:text-[#FFC928]" />
              Random Practice
            </button>

            <button
              type="button"
              disabled={subjectQuestions.length === 0}
              onClick={() => launchMode('mock')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FFC928] hover:bg-[#f2bd1e] text-[#102A43] text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0"
            >
              <Clock className="w-4 h-4" />
              Full Mock Exam
            </button>

            {onDownloadPack && (
              <button
                type="button"
                onClick={() =>
                  onDownloadPack(
                    activeSubject,
                    allYearsMode || selectedYears.length !== 1 ? 'all' : selectedYears[0],
                    selectedTopic !== 'All' ? selectedTopic : undefined
                  )
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-xs sm:text-sm font-semibold hover:border-[#1261B5] transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4 text-[#1261B5] dark:text-[#FFC928]" />
                {isPro ? 'Save Offline Pack' : 'Offline Pack (Pro)'}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* YEAR-BY-YEAR PAST QUESTION ARCHIVE & TOPICS GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Year-by-Year Archive */}
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-lg font-bold text-[#102A43] dark:text-white">
                {activeSubject.name} – Past Question Archive
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Availability reflects verified and uploaded content by examination year.
              </p>
            </div>
            <button
              type="button"
              disabled={subjectQuestions.length === 0}
              onClick={() => launchMode('subject', [], 'All', 'All')}
              className="px-3.5 py-2 rounded-xl bg-[#EAF3FF] dark:bg-[#1261B5]/30 text-[#1261B5] dark:text-[#FFC928] text-xs font-bold hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              Practise All Years ({subjectQuestions.length})
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-700/70">
            {AVAILABLE_EXAM_YEARS.map((y) => {
              const count = yearCounts[y] || 0;
              const p1Count = subjectQuestions.filter((q) => q.year === y && q.paper === 'Paper 1').length;
              const p2Count = subjectQuestions.filter((q) => q.year === y && q.paper === 'Paper 2').length;

              return (
                <div
                  key={y}
                  className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-10 rounded-xl bg-[#F4F6F9] dark:bg-[#0B192C] flex items-center justify-center font-bold text-sm text-[#102A43] dark:text-white tabular-nums">
                      {y}
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-[#102A43] dark:text-slate-100">
                        {examType} {y} · {activeSubject.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {count > 0
                          ? `${count} available question${count === 1 ? '' : 's'} (Paper 1: ${p1Count} · Paper 2: ${p2Count})`
                          : 'No verified questions uploaded for this year yet'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={count === 0}
                      onClick={() => launchMode('full_paper', [y], 'All', 'All')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1261B5] text-white text-xs font-semibold hover:bg-[#0F4F94] disabled:opacity-40 transition-colors whitespace-nowrap"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Full Past Paper
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Curriculum Topics List */}
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-lg font-bold text-[#102A43] dark:text-white">
                Syllabus Topics
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Practise any topic across all available years
              </p>
            </div>
            <SlidersHorizontal className="w-4 h-4 text-slate-400" />
          </div>

          <div className="space-y-3">
            {activeSubject.topics.map((topic) => {
              const tCount = subjectQuestions.filter((q) => q.topic === topic.name).length;
              return (
                <div
                  key={topic.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-700/80 p-3.5 hover:border-[#1261B5] transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-[#102A43] dark:text-white">
                        {topic.name}
                      </div>
                      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {topic.subtopics.join(' · ')}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={tCount === 0}
                      onClick={() => launchMode('topic', [], 'All', topic.name)}
                      className="px-3 py-1.5 rounded-lg bg-[#EAF3FF] dark:bg-[#0B192C] text-[#1261B5] dark:text-[#FFC928] text-xs font-bold hover:bg-[#1261B5] hover:text-white disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 tabular-nums"
                    >
                      Practise ({tCount})
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Matching Question Preview Strip */}
      {filteredQuestions.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h3 className="text-base font-bold text-[#102A43] dark:text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#1261B5] dark:text-[#FFC928]" />
              Preview Matching Questions ({filteredQuestions.length})
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> Year & paper always visible
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredQuestions.slice(0, 6).map((q) => (
              <div
                key={q.id}
                className="rounded-xl border border-slate-200 dark:border-slate-700/80 p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-semibold text-[#1261B5] dark:text-[#FFC928] tabular-nums">
                    {q.examType} {q.year} · {q.subjectName} · {q.paper} · Q{q.questionNumber}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Topic: {q.topic} · {q.contentOrigin === 'verified_past' ? 'Verified Past Question' : 'Teacher Practice'}
                  </div>
                  <p className="mt-2 text-sm text-[#102A43] dark:text-slate-100 line-clamp-2">
                    {q.questionText}
                  </p>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      onStartPractice({
                        mode: 'year',
                        examType: q.examType,
                        programme: q.programme,
                        subject: activeSubject,
                        years: [q.year],
                        topic: q.topic,
                        questions: [q, ...filteredQuestions.filter((item) => item.id !== q.id)],
                      })
                    }
                    className="text-xs font-bold text-[#1261B5] dark:text-[#FFC928] hover:underline"
                  >
                    Open Question →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
