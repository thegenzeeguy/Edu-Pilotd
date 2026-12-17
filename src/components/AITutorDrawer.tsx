import React, { useState } from 'react';
import { Bot, Lock, Send, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { QuestionRecord } from '../types';

interface Message {
  role: 'user' | 'assistant';
  text: string;
}

const QUICK_PROMPTS = [
  'Explain this question',
  'Why is this answer correct?',
  'Why is my answer wrong?',
  'Show me the steps',
  'Explain it in simpler language',
  'Give me another example',
  'Help me understand this topic',
];

export const AITutorDrawer: React.FC<{
  question: QuestionRecord;
  studentAnswer?: string;
  onRequestUpgrade: () => void;
}> = ({ question, studentAnswer, onRequestUpgrade }) => {
  const { user, profile, isPro, isOnline, getIdToken } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const askTutor = async (promptText: string) => {
    if (!promptText.trim() || loading) return;
    if (!user) {
      setError('Please sign in with your ExamPilot account to use the AI Tutor.');
      return;
    }
    if (!isOnline) {
      setError('AI Tutor requires an internet connection. Your downloaded offline packs remain available.');
      return;
    }

    setError(null);
    const nextHistory: Message[] = [...messages, { role: 'user', text: promptText.trim() }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const idToken = await getIdToken();
      const res = await fetch('/api/ai-tutor', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
          'x-exampilot-pro-token': profile?.proEntitlementToken || '',
        },
        body: JSON.stringify({
          examType: question.examType,
          programme: question.programme,
          subjectName: question.subjectName,
          topic: question.topic,
          subtopic: question.subtopic,
          year: question.year,
          paper: question.paper,
          questionNumber: question.questionNumber,
          questionText: question.questionText,
          options: question.options,
          studentAnswer: studentAnswer || 'Not selected yet',
          correctAnswer: question.correctAnswer,
          verifiedExplanation: question.explanation,
          contentOrigin: question.contentOrigin,
          userPrompt: promptText.trim(),
          chatHistory: messages,
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'AI Tutor request could not be completed.');
      }
      setMessages([...nextHistory, { role: 'assistant', text: data.reply }]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Tutor.');
    } finally {
      setLoading(false);
    }
  };

  if (!isPro) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-[#EAF3FF]/60 dark:bg-[#102A43] p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1261B5] text-[#FFC928] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-[#102A43] dark:text-white">
                ExamPilot AI Tutor (Pro Only)
              </h4>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Get step-by-step calculations, simple concept breakdowns, and curriculum-aligned examples for this {question.subjectName} ({question.year}) question.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRequestUpgrade}
            className="px-4 py-2 rounded-xl bg-[#FFC928] text-[#102A43] text-xs font-bold hover:bg-[#f2bd1e] transition-colors whitespace-nowrap shrink-0"
          >
            Upgrade to Pro
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#102A43] p-5">
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-700/70">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#1261B5] text-[#FFC928] flex items-center justify-center">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[#102A43] dark:text-white">
              ExamPilot AI Tutor
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {question.examType} {question.year} · {question.subjectName} · {question.topic}
            </p>
          </div>
        </div>
        <span className="text-[11px] font-semibold text-[#1261B5] dark:text-[#FFC928] inline-flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5" /> Pro Active
        </span>
      </div>

      {/* Quick Prompt Chips */}
      <div className="mt-3 flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => askTutor(q)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F4F6F9] dark:bg-[#0B192C] hover:border-[#1261B5] text-xs font-medium text-[#102A43] dark:text-slate-200 transition-colors disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 px-3 py-2 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {messages.length > 0 && (
        <div className="mt-4 space-y-3 max-h-72 overflow-y-auto pr-1">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`rounded-xl p-3 text-sm leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-[#1261B5] text-white ml-6'
                  : 'bg-[#F4F6F9] dark:bg-[#0B192C] text-[#102A43] dark:text-slate-100 border border-slate-200 dark:border-slate-700 mr-4'
              }`}
            >
              <div className="text-[11px] font-semibold opacity-75 mb-1">
                {m.role === 'user' ? 'You' : 'ExamPilot Tutor (AI-generated guidance)'}
              </div>
              {m.text}
            </div>
          ))}
          {loading && (
            <div className="rounded-xl p-3 text-xs text-slate-500 dark:text-slate-400 bg-[#F4F6F9] dark:bg-[#0B192C]">
              Preparing step-by-step explanation...
            </div>
          )}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          askTutor(input);
        }}
        className="mt-3 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a follow-up question about this topic..."
          className="flex-1 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3.5 py-2 text-sm text-[#102A43] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1261B5]"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send message to AI Tutor"
          className="p-2.5 rounded-xl bg-[#1261B5] text-white hover:bg-[#0F4F94] disabled:opacity-50 transition-colors"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
