import React, { useMemo } from 'react';
import { Award, BarChart3, Lock, RotateCcw, TrendingUp } from 'lucide-react';
import { PracticeSessionRecord } from '../types';

interface Props {
  latestSession?: PracticeSessionRecord | null;
  sessions: PracticeSessionRecord[];
  isPro: boolean;
  onPracticeWeakTopic?: (subjectName: string, topic: string) => void;
  onRequestUpgrade: () => void;
  onClearLatest?: () => void;
}

export const ResultsAnalyticsView: React.FC<Props> = ({
  latestSession,
  sessions,
  isPro,
  onPracticeWeakTopic,
  onRequestUpgrade,
  onClearLatest,
}) => {
  const aggregate = useMemo(() => {
    const totalQuestions = sessions.reduce((s, r) => s + r.totalQuestions, 0);
    const totalCorrect = sessions.reduce((s, r) => s + r.correctCount, 0);
    const avgAccuracy = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;

    const topicMap: Record<string, { subject: string; correct: number; total: number }> = {};
    const subjectMap: Record<string, { correct: number; total: number }> = {};

    for (const sess of sessions) {
      if (!subjectMap[sess.subjectName]) subjectMap[sess.subjectName] = { correct: 0, total: 0 };
      subjectMap[sess.subjectName].correct += sess.correctCount;
      subjectMap[sess.subjectName].total += sess.totalQuestions;

      if (sess.topicBreakdown) {
        for (const [topic, stats] of Object.entries(sess.topicBreakdown)) {
          const key = `${sess.subjectName}::${topic}`;
          if (!topicMap[key]) topicMap[key] = { subject: sess.subjectName, correct: 0, total: 0 };
          topicMap[key].correct += stats.correct;
          topicMap[key].total += stats.total;
        }
      }
    }

    const topicsList = Object.entries(topicMap).map(([key, val]) => {
      const [, topic] = key.split('::');
      const pct = val.total > 0 ? Math.round((val.correct / val.total) * 100) : 0;
      return { subject: val.subject, topic, correct: val.correct, total: val.total, pct };
    });

    const sortedWeak = [...topicsList].sort((a, b) => a.pct - b.pct);
    const strong = [...topicsList].sort((a, b) => b.pct - a.pct)[0];
    const weak = sortedWeak.find((t) => t.pct < 75) || sortedWeak[0];

    const subjectsList = Object.entries(subjectMap).map(([name, val]) => ({
      name,
      ...val,
      pct: val.total > 0 ? Math.round((val.correct / val.total) * 100) : 0,
    }));

    return { totalQuestions, totalCorrect, avgAccuracy, topicsList, sortedWeak, strong, weak, subjectsList };
  }, [sessions]);

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}m ${s}s`;
  };

  const trendPoints = useMemo(() => {
    const recent = [...sessions].slice(0, 8).reverse();
    if (recent.length === 0) return '';
    return recent
      .map((s, idx) => {
        const x = recent.length === 1 ? 150 : (idx / (recent.length - 1)) * 280 + 10;
        const y = 100 - Math.max(5, Math.min(95, s.accuracy));
        return `${x},${y}`;
      })
      .join(' ');
  }, [sessions]);

  return (
    <div className="space-y-6">
      {/* Latest Session Report Card */}
      {latestSession && (
        <section className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-700/80">
            <div>
              <p className="text-xs font-semibold text-[#1261B5] dark:text-[#FFC928]">
                Completed Session Report · {latestSession.examType} {latestSession.year || 'All Years'}
              </p>
              <h2 className="mt-1 text-2xl font-bold text-[#102A43] dark:text-white">
                {latestSession.subjectName} · {latestSession.topic || 'All Topics'}
              </h2>
            </div>
            {onClearLatest && (
              <button
                type="button"
                onClick={onClearLatest}
                className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold"
              >
                Dismiss Report
              </button>
            )}
          </div>

          <div className="mt-6 grid grid-cols-2 sm:grid-cols-5 gap-4">
            <div className="rounded-xl bg-[#EAF3FF] dark:bg-[#0B192C] p-4">
              <div className="text-xs text-slate-600 dark:text-slate-400">Accuracy</div>
              <div className="mt-1 text-2xl font-extrabold text-[#1261B5] dark:text-[#FFC928] tabular-nums">
                {latestSession.accuracy}%
              </div>
            </div>
            <div className="rounded-xl bg-[#F4F6F9] dark:bg-[#0B192C] p-4">
              <div className="text-xs text-slate-600 dark:text-slate-400">Total Questions</div>
              <div className="mt-1 text-2xl font-bold tabular-nums">{latestSession.totalQuestions}</div>
            </div>
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 p-4">
              <div className="text-xs text-emerald-700 dark:text-emerald-300">Correct</div>
              <div className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                {latestSession.correctCount}
              </div>
            </div>
            <div className="rounded-xl bg-red-50 dark:bg-red-950/40 p-4">
              <div className="text-xs text-red-700 dark:text-red-300">Incorrect</div>
              <div className="mt-1 text-2xl font-bold text-red-700 dark:text-red-300 tabular-nums">
                {latestSession.incorrectCount}
              </div>
            </div>
            <div className="rounded-xl bg-[#F4F6F9] dark:bg-[#0B192C] p-4">
              <div className="text-xs text-slate-600 dark:text-slate-400">Time Spent</div>
              <div className="mt-1 text-2xl font-bold tabular-nums">
                {formatDuration(latestSession.durationSeconds)}
              </div>
            </div>
          </div>

          {latestSession.unansweredCount > 0 && (
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Unanswered questions: {latestSession.unansweredCount}
            </p>
          )}
        </section>
      )}

      {/* Overall Performance & Weak Topic Recommendation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-lg font-bold text-[#102A43] dark:text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#1261B5] dark:text-[#FFC928]" />
              Accuracy Improvement Over Time
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {sessions.length} session{sessions.length === 1 ? '' : 's'}
            </span>
          </div>

          {sessions.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Complete a practice set or mock exam to track your score progression here.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0B192C] p-4 border border-slate-200 dark:border-slate-700/70">
                <svg viewBox="0 0 300 110" className="w-full h-36" aria-label="Score progression chart">
                  <line x1="10" y1="25" x2="290" y2="25" stroke="currentColor" strokeOpacity="0.1" />
                  <line x1="10" y1="50" x2="290" y2="50" stroke="currentColor" strokeOpacity="0.1" />
                  <line x1="10" y1="75" x2="290" y2="75" stroke="currentColor" strokeOpacity="0.1" />
                  {trendPoints && (
                    <polyline
                      fill="none"
                      stroke="#1261B5"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={trendPoints}
                    />
                  )}
                  {[...sessions]
                    .slice(0, 8)
                    .reverse()
                    .map((s, idx, arr) => {
                      const cx = arr.length === 1 ? 150 : (idx / (arr.length - 1)) * 280 + 10;
                      const cy = 100 - Math.max(5, Math.min(95, s.accuracy));
                      return (
                        <circle
                          key={s.id}
                          cx={cx}
                          cy={cy}
                          r="4.5"
                          fill="#FFC928"
                          stroke="#1261B5"
                          strokeWidth="2"
                        />
                      );
                    })}
                </svg>
              </div>

              <div className="space-y-2.5">
                {aggregate.subjectsList.map((subj) => (
                  <div key={subj.name}>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span>{subj.name}</span>
                      <span className="tabular-nums">
                        {subj.pct}% ({subj.correct}/{subj.total})
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full bg-[#1261B5] dark:bg-[#FFC928]"
                        style={{ width: `${subj.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5">
          <div>
            <h3 className="text-lg font-bold text-[#102A43] dark:text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-[#FFC928]" />
              Recommended Revision
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {aggregate.strong && aggregate.weak && aggregate.strong.topic !== aggregate.weak.topic
                ? `You scored ${aggregate.strong.pct}% in ${aggregate.strong.topic}. Consider revising ${aggregate.weak.topic} (${aggregate.weak.pct}%) next.`
                : aggregate.weak
                  ? `Focus on ${aggregate.weak.topic} (${aggregate.weak.pct}% accuracy) to boost your overall score.`
                  : 'Complete a practice quiz to generate personalised topic recommendations.'}
            </p>
            {aggregate.weak && onPracticeWeakTopic && (
              <button
                type="button"
                onClick={() => onPracticeWeakTopic(aggregate.weak!.subject, aggregate.weak!.topic)}
                className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1261B5] text-white text-xs font-bold hover:bg-[#0F4F94]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Practise {aggregate.weak.topic}
              </button>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-700/80">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-bold flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-[#1261B5] dark:text-[#FFC928]" />
                Pro Advanced Learning Insights
              </h4>
              {!isPro && <Lock className="w-4 h-4 text-slate-400" />}
            </div>

            {isPro ? (
              <div className="space-y-2.5 text-xs">
                {aggregate.sortedWeak.slice(0, 4).map((t) => (
                  <div
                    key={`${t.subject}-${t.topic}`}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-[#F4F6F9] dark:bg-[#0B192C]"
                  >
                    <div>
                      <div className="font-semibold text-[#102A43] dark:text-white">{t.topic}</div>
                      <div className="text-slate-500 dark:text-slate-400">{t.subject}</div>
                    </div>
                    <span
                      className={`font-bold tabular-nums ${
                        t.pct >= 75
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {t.pct}%
                    </span>
                  </div>
                ))}
                {aggregate.sortedWeak.length === 0 && (
                  <p className="text-slate-500 dark:text-slate-400">
                    Detailed per-topic mastery breakdown unlocks automatically as you practise topics.
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-xl bg-[#EAF3FF] dark:bg-[#0B192C] p-4 space-y-2">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Upgrade to ExamPilot Pro for granular topic mastery matrices, speed diagnostics, and personalised revision paths.
                </p>
                <button
                  type="button"
                  onClick={onRequestUpgrade}
                  className="px-3.5 py-2 rounded-lg bg-[#FFC928] text-[#102A43] text-xs font-bold"
                >
                  Unlock Pro Analytics
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
