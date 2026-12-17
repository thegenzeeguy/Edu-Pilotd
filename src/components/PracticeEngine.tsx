import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Send,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import { playFeedbackSound } from '../lib/sound';
import { PracticeSessionRecord, QuestionRecord } from '../types';
import { AITutorDrawer } from './AITutorDrawer';
import { QuestionDiagram } from './QuestionDiagram';
import { PracticeLaunchConfig } from './QuestionLibraryExplorer';

interface Props {
  config: PracticeLaunchConfig;
  onExit: () => void;
  onComplete: (session: PracticeSessionRecord) => void;
  onRequestUpgrade: () => void;
}

const ENCOURAGING_CORRECT = [
  'Excellent work! You nailed the concept.',
  'Spot on! Keep that momentum going.',
  'Correct! Your preparation is paying off.',
];

const ENCOURAGING_WRONG = [
  'Not quite—review the explanation below and lock in the key step.',
  'Good attempt! Check the verified solution to sharpen this topic.',
  'Almost there—understanding why this differs will boost your exam score.',
];

export const PracticeEngine: React.FC<Props> = ({
  config,
  onExit,
  onComplete,
  onRequestUpgrade,
}) => {
  const { user, profile, bookmarks, toggleBookmark, updateBookmarkNote, recordSession, saveProfile } = useAuth();
  const isMockExam = config.mode === 'mock' || config.mode === 'full_paper';

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [selfMarkedMap, setSelfMarkedMap] = useState<Record<string, 'correct' | 'needs_work'>>({});
  const [soundEnabled, setSoundEnabled] = useState<boolean>(profile?.soundEnabled ?? true);

  // Timer
  const totalSeconds = (config.durationMinutes || 0) * 60;
  const [secondsLeft, setSecondsLeft] = useState<number>(totalSeconds);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const submittedRef = useRef(false);

  // Bookmark Note & Report Modal
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [revisionList, setRevisionList] = useState('General Revision');
  const [isDifficult, setIsDifficult] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportSuccess, setReportSuccess] = useState(false);

  const currentQ: QuestionRecord = config.questions[currentIndex];
  const existingBookmark = bookmarks.find((b) => b.questionId === currentQ?.id);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      if (isMockExam && totalSeconds > 0) {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            if (!submittedRef.current) {
              handleSubmitExam();
            }
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMockExam, totalSeconds]);

  const selectedAnswer = answers[currentQ.id] || '';
  const isChecked = Boolean(checkedMap[currentQ.id]);

  const isObjective =
    currentQ.questionType === 'multiple_choice' || currentQ.questionType === 'true_false';

  const isAnswerCorrect = useMemo(() => {
    if (!selectedAnswer) return false;
    if (isObjective) {
      return selectedAnswer.trim().toUpperCase() === currentQ.correctAnswer.trim().toUpperCase();
    }
    if (currentQ.questionType === 'short_answer') {
      return (
        selectedAnswer.trim().toLowerCase() === currentQ.correctAnswer.trim().toLowerCase() ||
        selfMarkedMap[currentQ.id] === 'correct'
      );
    }
    return selfMarkedMap[currentQ.id] === 'correct';
  }, [selectedAnswer, isObjective, currentQ, selfMarkedMap]);

  const handleSelectOption = (optKey: string) => {
    if (!isMockExam && isChecked) return;
    setAnswers((prev) => ({ ...prev, [currentQ.id]: optKey }));
  };

  const handleCheckAnswer = () => {
    if (!selectedAnswer) return;
    setCheckedMap((prev) => ({ ...prev, [currentQ.id]: true }));
    if (isObjective || currentQ.questionType === 'short_answer') {
      const correct =
        isObjective
          ? selectedAnswer.trim().toUpperCase() === currentQ.correctAnswer.trim().toUpperCase()
          : selectedAnswer.trim().toLowerCase() === currentQ.correctAnswer.trim().toLowerCase();
      playFeedbackSound(correct, soundEnabled);
    }
  };

  const handleToggleSound = async () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (profile) {
      saveProfile({ soundEnabled: next }).catch(() => {});
    }
  };

  const handleSubmitExam = async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;

    let correctCount = 0;
    let incorrectCount = 0;
    let unansweredCount = 0;
    const topicBreakdown: Record<string, { correct: number; total: number }> = {};

    for (const q of config.questions) {
      if (!topicBreakdown[q.topic]) {
        topicBreakdown[q.topic] = { correct: 0, total: 0 };
      }
      topicBreakdown[q.topic].total += 1;

      const ans = answers[q.id];
      if (!ans || !ans.trim()) {
        unansweredCount += 1;
        continue;
      }

      let ok = false;
      if (q.questionType === 'multiple_choice' || q.questionType === 'true_false') {
        ok = ans.trim().toUpperCase() === q.correctAnswer.trim().toUpperCase();
      } else if (q.questionType === 'short_answer') {
        ok =
          ans.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase() ||
          selfMarkedMap[q.id] === 'correct';
      } else {
        ok = selfMarkedMap[q.id] === 'correct';
      }

      if (ok) {
        correctCount += 1;
        topicBreakdown[q.topic].correct += 1;
      } else {
        incorrectCount += 1;
      }
    }

    const total = config.questions.length;
    const accuracy = total > 0 ? Math.round((correctCount / total) * 100) : 0;

    const session: PracticeSessionRecord = {
      id: `sess_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      uid: user?.uid || 'guest',
      mode: config.mode,
      examType: config.examType,
      subjectId: config.subject.id,
      subjectName: config.subject.name,
      programme: config.programme || '',
      year: config.years.length > 0 ? config.years.join(', ') : 'All Years',
      topic: config.topic || 'All Topics',
      totalQuestions: total,
      correctCount,
      incorrectCount,
      unansweredCount,
      accuracy,
      durationSeconds: elapsedSeconds,
      topicBreakdown,
      source: config.isOfflineSession ? 'offline_sync' : 'online',
      createdAtMs: Date.now(),
    };

    if (user) {
      await recordSession(session);
    }
    onComplete(session);
  };

  const handleOpenBookmarkNotes = async () => {
    if (!existingBookmark) {
      await toggleBookmark(currentQ, '', 'General Revision', false);
    }
    setNoteText(existingBookmark?.note || '');
    setRevisionList(existingBookmark?.revisionList || 'General Revision');
    setIsDifficult(existingBookmark?.isDifficult || false);
    setNoteOpen(true);
  };

  const handleSaveBookmarkNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (existingBookmark) {
      await updateBookmarkNote(existingBookmark.id, noteText, revisionList, isDifficult);
    } else {
      await toggleBookmark(currentQ, noteText, revisionList, isDifficult);
    }
    setNoteOpen(false);
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !reportReason.trim()) return;
    const reportId = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    await setDoc(doc(db, 'errorReports', reportId), {
      id: reportId,
      uid: user.uid,
      questionId: currentQ.id,
      reason: reportReason.trim().slice(0, 1000),
      status: 'open',
      createdAt: serverTimestamp(),
    });
    setReportSuccess(true);
    setReportReason('');
    setTimeout(() => {
      setReportOpen(false);
      setReportSuccess(false);
    }, 1500);
  };

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const answeredCount = Object.keys(answers).filter((k) => answers[k]?.trim()).length;
  const progressPct = Math.round(((currentIndex + 1) / config.questions.length) * 100);

  return (
    <div className="space-y-5">
      {/* Top Practice Session Bar */}
      <div className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold hover:bg-[#F4F6F9] dark:hover:bg-[#0B192C]"
          >
            <ChevronLeft className="w-4 h-4" /> Back
          </button>
          <div>
            <div className="text-sm font-bold text-[#102A43] dark:text-white">
              {config.subject.name} · {config.mode.replace('_', ' ').toUpperCase()}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Answered {answeredCount} of {config.questions.length}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isMockExam && totalSeconds > 0 ? (
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold tabular-nums ${
                secondsLeft < 120
                  ? 'bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300'
                  : 'bg-[#EAF3FF] dark:bg-[#0B192C] text-[#1261B5] dark:text-[#FFC928]'
              }`}
            >
              <Clock className="w-4 h-4" />
              {formatTime(secondsLeft)}
            </div>
          ) : (
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> {formatTime(elapsedSeconds)}
            </div>
          )}

          <button
            type="button"
            onClick={handleToggleSound}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#1261B5]"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={handleSubmitExam}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFC928] hover:bg-[#f2bd1e] text-[#102A43] text-xs font-bold transition-colors whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" /> Submit
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
        <div
          className="h-full bg-[#1261B5] dark:bg-[#FFC928] transition-all duration-200"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Question Stage */}
        <div className="lg:col-span-8 space-y-5">
          <article className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-5 sm:p-8 shadow-sm">
            {/* Mandatory Metadata Header */}
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-700/80">
              <div>
                <div className="text-sm font-bold text-[#1261B5] dark:text-[#FFC928] tabular-nums">
                  {currentQ.examType} {currentQ.year} · {currentQ.subjectName} · {currentQ.paper}
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  Question {currentIndex + 1} of {config.questions.length} (Original Q{currentQ.questionNumber}) · Topic: {currentQ.topic}
                  {currentQ.subtopic ? ` · ${currentQ.subtopic}` : ''}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {currentQ.contentOrigin === 'verified_past'
                    ? 'Verified Past Examination Question'
                    : 'Teacher-Created Practice Question'}{' '}
                  · {currentQ.sourceReference}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenBookmarkNotes}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                    existingBookmark
                      ? 'border-[#FFC928] bg-[#FFC928]/15 text-[#102A43] dark:text-[#FFC928]'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Bookmark className={`w-3.5 h-3.5 ${existingBookmark ? 'fill-current' : ''}`} />
                  {existingBookmark ? 'Saved' : 'Bookmark'}
                </button>
                {user && (
                  <button
                    type="button"
                    onClick={() => setReportOpen(true)}
                    aria-label="Report question issue"
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-600"
                  >
                    <Flag className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Question Stem */}
            <div className="mt-6 text-base sm:text-lg font-medium text-[#102A43] dark:text-white leading-relaxed whitespace-pre-wrap">
              {currentQ.questionText}
            </div>

            <QuestionDiagram question={currentQ} />

            {/* Answer Input Area */}
            {isObjective && currentQ.options ? (
              <div className="mt-6 space-y-3">
                {(['A', 'B', 'C', 'D'] as const).map((key) => {
                  const text = currentQ.options![key];
                  const isSelected = selectedAnswer === key;
                  const isCorrectOption = currentQ.correctAnswer.toUpperCase() === key;
                  const showFeedback = !isMockExam && isChecked;

                  let cardClasses =
                    'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B192C] hover:border-[#1261B5]';
                  if (showFeedback) {
                    if (isCorrectOption) {
                      cardClasses =
                        'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-100';
                    } else if (isSelected && !isCorrectOption) {
                      cardClasses =
                        'border-red-600 bg-red-50 dark:bg-red-950/50 text-red-900 dark:text-red-100';
                    }
                  } else if (isSelected) {
                    cardClasses =
                      'border-[#1261B5] bg-[#EAF3FF] dark:bg-[#1261B5]/25 text-[#102A43] dark:text-white';
                  }

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleSelectOption(key)}
                      className={`w-full flex items-center justify-between gap-4 p-4 rounded-xl border text-left transition-colors min-h-[52px] ${cardClasses}`}
                    >
                      <div className="flex items-center gap-3.5">
                        <span
                          className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold shrink-0 ${
                            isSelected
                              ? 'bg-[#1261B5] text-white'
                              : 'bg-[#F4F6F9] dark:bg-[#102A43] text-[#102A43] dark:text-slate-200'
                          }`}
                        >
                          {key}
                        </span>
                        <span className="text-sm sm:text-base font-medium">{text}</span>
                      </div>

                      {showFeedback && isCorrectOption && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                          <CheckCircle2 className="w-5 h-5" /> Correct
                        </span>
                      )}
                      {showFeedback && isSelected && !isCorrectOption && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700 dark:text-red-300 shrink-0">
                          <XCircle className="w-5 h-5" /> Incorrect
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-6 space-y-3">
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {currentQ.questionType === 'short_answer'
                    ? 'Enter your answer:'
                    : 'Write your structured / essay response:'}
                </label>
                <textarea
                  rows={currentQ.questionType === 'short_answer' ? 2 : 5}
                  value={selectedAnswer}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [currentQ.id]: e.target.value }))}
                  placeholder="Type your response here..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] p-3.5 text-sm text-[#102A43] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1261B5]"
                />
                {!isMockExam && isChecked && (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Self-check against the rubric below:
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelfMarkedMap((p) => ({ ...p, [currentQ.id]: 'correct' }))}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                        selfMarkedMap[currentQ.id] === 'correct'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      Matches Key Points
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelfMarkedMap((p) => ({ ...p, [currentQ.id]: 'needs_work' }))}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                        selfMarkedMap[currentQ.id] === 'needs_work'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      Needs Revision
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Immediate Feedback Banner (Hidden in Mock Exam until submission) */}
            {!isMockExam && isChecked && (
              <div
                className={`mt-6 rounded-xl border p-4 ${
                  isAnswerCorrect
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                    : 'bg-[#EAF3FF] dark:bg-[#0B192C] border-blue-200 dark:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[#102A43] dark:text-white">
                  {isAnswerCorrect ? (
                    <>
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      <span>{ENCOURAGING_CORRECT[currentIndex % ENCOURAGING_CORRECT.length]}</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-5 h-5 text-red-600" />
                      <span>{ENCOURAGING_WRONG[currentIndex % ENCOURAGING_WRONG.length]}</span>
                    </>
                  )}
                </div>

                <div className="mt-2.5 text-sm text-[#102A43] dark:text-slate-200">
                  <span className="font-bold">Verified Answer: </span>
                  {currentQ.correctAnswer}
                </div>
                <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  <span className="font-semibold">Explanation: </span>
                  {currentQ.explanation}
                </p>
                {(currentQ.questionType === 'structured' || currentQ.questionType === 'essay') && (
                  <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                    Note: Practice marking rubrics are self-study guides and do not represent official WAEC grades.
                  </p>
                )}
              </div>
            )}

            {/* Navigation Footer */}
            <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-semibold disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>

              <div className="flex items-center gap-2.5">
                {!isMockExam && !isChecked && (
                  <button
                    type="button"
                    disabled={!selectedAnswer}
                    onClick={handleCheckAnswer}
                    className="px-5 py-2.5 rounded-xl bg-[#FFC928] hover:bg-[#f2bd1e] text-[#102A43] text-sm font-bold disabled:opacity-40 transition-colors"
                  >
                    Check Answer
                  </button>
                )}

                {currentIndex < config.questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIndex((i) => i + 1)}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#1261B5] hover:bg-[#0F4F94] text-white text-sm font-bold transition-colors"
                  >
                    Next Question <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubmitExam}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#1261B5] hover:bg-[#0F4F94] text-white text-sm font-bold transition-colors"
                  >
                    Finish & View Results
                  </button>
                )}
              </div>
            </div>
          </article>

          {/* AI Tutor Panel */}
          <AITutorDrawer
            question={currentQ}
            studentAnswer={selectedAnswer}
            onRequestUpgrade={onRequestUpgrade}
          />
        </div>

        {/* Question Number Navigator Sidebar */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
            <h3 className="text-sm font-bold text-[#102A43] dark:text-white">
              Question Navigator
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Jump to any question in this session
            </p>

            <div className="mt-4 grid grid-cols-5 gap-2">
              {config.questions.map((q, idx) => {
                const isCurr = idx === currentIndex;
                const isAns = Boolean(answers[q.id]?.trim());
                const isBk = bookmarks.some((b) => b.questionId === q.id);

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={`relative h-10 rounded-xl text-xs font-bold tabular-nums border transition-colors ${
                      isCurr
                        ? 'bg-[#1261B5] text-white border-[#1261B5]'
                        : isAns
                          ? 'bg-[#EAF3FF] dark:bg-[#1261B5]/30 text-[#1261B5] dark:text-[#FFC928] border-[#1261B5]/40'
                          : 'bg-[#F4F6F9] dark:bg-[#0B192C] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {idx + 1}
                    {isBk && (
                      <span
                        aria-label="Bookmarked"
                        className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#FFC928]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700/70 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex items-center justify-between">
                <span>Answered</span>
                <span className="font-bold tabular-nums">{answeredCount}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Unanswered</span>
                <span className="font-bold tabular-nums">{config.questions.length - answeredCount}</span>
              </div>
              {isMockExam && (
                <p className="pt-2 text-[11px] text-slate-500 dark:text-slate-400">
                  Mock Mode: Answers and explanations stay hidden until you submit.
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Bookmark & Note Modal */}
      {noteOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveBookmarkNote}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-700 p-6 shadow-xl space-y-4"
          >
            <h3 className="text-lg font-bold text-[#102A43] dark:text-white">
              Revision Bookmark & Note
            </h3>
            <div>
              <label className="block text-xs font-semibold mb-1">Revision List</label>
              <input
                type="text"
                value={revisionList}
                onChange={(e) => setRevisionList(e.target.value)}
                placeholder="e.g. Exam Week Physics"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Personal Study Note</label>
              <textarea
                rows={3}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Write a reminder or formula note..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3.5 py-2 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={isDifficult}
                onChange={(e) => setIsDifficult(e.target.checked)}
                className="rounded border-slate-300"
              />
              Mark as difficult question for targeted revision
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNoteOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold"
              >
                Close
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#1261B5] text-white text-xs font-bold"
              >
                Save Note
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Report Error Modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleReportSubmit}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-700 p-6 shadow-xl space-y-4"
          >
            <h3 className="text-lg font-bold text-[#102A43] dark:text-white">
              Report Question Issue
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Help keep ExamPilot accurate. Reports go directly to our curriculum administrators.
            </p>
            {reportSuccess ? (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/60 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                Report submitted. Thank you for helping improve ExamPilot!
              </div>
            ) : (
              <textarea
                rows={3}
                required
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Describe the typo, year error, or answer key concern..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3.5 py-2 text-sm"
              />
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold"
              >
                Cancel
              </button>
              {!reportSuccess && (
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#1261B5] text-white text-xs font-bold"
                >
                  Submit Report
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
