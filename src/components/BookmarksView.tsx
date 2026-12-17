import React, { useMemo, useState } from 'react';
import { Bookmark, Play, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getSubjectById } from '../data/curriculum';
import { QuestionRecord } from '../types';
import { PracticeLaunchConfig } from './QuestionLibraryExplorer';

export const BookmarksView: React.FC<{
  onStartPractice: (config: PracticeLaunchConfig) => void;
}> = ({ onStartPractice }) => {
  const { bookmarks, questions, updateBookmarkNote, deleteBookmark } = useAuth();
  const [selectedList, setSelectedList] = useState<string>('All');
  const [onlyDifficult, setOnlyDifficult] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState('');
  const [draftList, setDraftList] = useState('');
  const [draftDiff, setDraftDiff] = useState(false);

  const lists = useMemo(() => {
    const set = new Set<string>(['All', 'General Revision']);
    bookmarks.forEach((b) => {
      if (b.revisionList) set.add(b.revisionList);
    });
    return Array.from(set);
  }, [bookmarks]);

  const filtered = useMemo(() => {
    return bookmarks.filter((b) => {
      if (selectedList !== 'All' && (b.revisionList || 'General Revision') !== selectedList) return false;
      if (onlyDifficult && !b.isDifficult) return false;
      return true;
    });
  }, [bookmarks, selectedList, onlyDifficult]);

  const savedQuestions: QuestionRecord[] = useMemo(() => {
    const ids = new Set(filtered.map((b) => b.questionId));
    return questions.filter((q) => ids.has(q.id));
  }, [filtered, questions]);

  const handlePractiseSaved = () => {
    if (savedQuestions.length === 0) return;
    const first = savedQuestions[0];
    const subj = getSubjectById(first.subjectId) || {
      id: first.subjectId,
      name: 'Bookmarked Revision',
      examType: first.examType,
      category: first.category,
      description: 'Saved revision questions',
      topics: [],
      paper1Minutes: 45,
      paper2Minutes: 60,
    };
    onStartPractice({
      mode: 'topic',
      examType: first.examType,
      subject: subj,
      years: [],
      topic: 'Bookmarked Questions',
      questions: savedQuestions,
    });
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#102A43] dark:text-white">
              Saved Questions & Revision Lists
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Review difficult past questions, personal notes, and custom revision sets.
            </p>
          </div>
          <button
            type="button"
            disabled={savedQuestions.length === 0}
            onClick={handlePractiseSaved}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1261B5] hover:bg-[#0F4F94] text-white text-xs font-bold disabled:opacity-40 transition-colors"
          >
            <Play className="w-4 h-4 fill-current" />
            Practise Saved Questions ({savedQuestions.length})
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-1.5">
            {lists.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setSelectedList(l)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  selectedList === l
                    ? 'bg-[#1261B5] text-white'
                    : 'bg-[#F4F6F9] dark:bg-[#0B192C] text-slate-600 dark:text-slate-300'
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          <label className="ml-auto flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyDifficult}
              onChange={(e) => setOnlyDifficult(e.target.checked)}
              className="rounded border-slate-300"
            />
            Difficult questions only
          </label>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-10 text-center">
          <Bookmark className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="mt-3 text-sm font-semibold text-[#102A43] dark:text-white">
            No bookmarked questions in this list yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Tap Bookmark while practising any question to save it with your own notes.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((b) => {
            const isEditing = editingId === b.id;
            return (
              <div
                key={b.id}
                className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#1261B5] dark:text-[#FFC928] tabular-nums">
                      {b.examType} {b.year} · {b.subjectName} · {b.topic}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      List: {b.revisionList || 'General Revision'}
                      {b.isDifficult ? ' · Marked Difficult' : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteBookmark(b.id)}
                    aria-label="Remove bookmark"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-sm text-[#102A43] dark:text-slate-100 line-clamp-3">
                  {b.questionPreview || b.questionId}
                </p>

                {isEditing ? (
                  <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-700">
                    <input
                      type="text"
                      value={draftList}
                      onChange={(e) => setDraftList(e.target.value)}
                      placeholder="Revision list name"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3 py-1.5 text-xs"
                    />
                    <textarea
                      rows={2}
                      value={draftNote}
                      onChange={(e) => setDraftNote(e.target.value)}
                      placeholder="Personal study note..."
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3 py-1.5 text-xs"
                    />
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={draftDiff}
                        onChange={(e) => setDraftDiff(e.target.checked)}
                      />
                      Difficult question
                    </label>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await updateBookmarkNote(b.id, draftNote, draftList, draftDiff);
                          setEditingId(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#1261B5] text-white text-xs font-bold"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-700/70 flex items-center justify-between gap-2">
                    <p className="text-xs text-slate-600 dark:text-slate-300 italic truncate">
                      {b.note ? `Note: ${b.note}` : 'No note added yet'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(b.id);
                        setDraftNote(b.note || '');
                        setDraftList(b.revisionList || 'General Revision');
                        setDraftDiff(b.isDifficult);
                      }}
                      className="text-xs font-semibold text-[#1261B5] dark:text-[#FFC928] shrink-0"
                    >
                      Edit Note
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
