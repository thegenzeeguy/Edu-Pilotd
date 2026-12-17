import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CloudUpload,
  Download,
  HardDrive,
  Lock,
  Play,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ALL_SUBJECTS, AVAILABLE_EXAM_YEARS, getSubjectById } from '../data/curriculum';
import {
  deleteOfflinePack,
  estimateStorageUsage,
  getAllOfflinePacks,
  getLastSyncDate,
  getPendingBookmarks,
  getPendingSessions,
  saveOfflinePack,
} from '../lib/offlineDb';
import { OfflinePack, SubjectDefinition } from '../types';
import { PracticeLaunchConfig } from './QuestionLibraryExplorer';

export const OfflineDownloadsView: React.FC<{
  onStartPractice: (config: PracticeLaunchConfig) => void;
  onRequestUpgrade: () => void;
}> = ({ onStartPractice, onRequestUpgrade }) => {
  const { user, profile, isPro, isOnline, questions, getIdToken, syncOfflineQueue } = useAuth();

  const [packs, setPacks] = useState<OfflinePack[]>([]);
  const [storage, setStorage] = useState<{ usedBytes: number; quotaBytes: number }>({
    usedBytes: 0,
    quotaBytes: 50 * 1024 * 1024,
  });
  const [pendingCount, setPendingCount] = useState(0);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState('wassce-physics');
  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all');
  const [selectedTopic, setSelectedTopic] = useState<string>('All');
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const refreshLocalState = async () => {
    const [p, st, ps, pb, ls] = await Promise.all([
      getAllOfflinePacks(),
      estimateStorageUsage(),
      getPendingSessions(),
      getPendingBookmarks(),
      getLastSyncDate(),
    ]);
    setPacks(p);
    setStorage(st);
    setPendingCount(ps.length + pb.length);
    setLastSync(ls);
  };

  useEffect(() => {
    refreshLocalState();
  }, []);

  const selectedSubject: SubjectDefinition =
    getSubjectById(selectedSubjectId) || ALL_SUBJECTS[0];

  const handleDownloadPack = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (!user) {
      setErrorMsg('Please sign in to download offline packs.');
      return;
    }
    if (!isPro) {
      onRequestUpgrade();
      return;
    }
    if (!isOnline) {
      setErrorMsg('Connect to the internet briefly to authorise and download new question packs.');
      return;
    }

    setDownloading(true);
    setDownloadProgress(20);
    try {
      const idToken = await getIdToken();
      const authRes = await fetch('/api/offline-packs/authorize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
          'x-exampilot-pro-token': profile?.proEntitlementToken || '',
        },
      });
      const authData = (await authRes.json()) as {
        authorized?: boolean;
        licenceNote?: string;
        error?: string;
      };
      if (!authRes.ok || !authData.authorized) {
        throw new Error(authData.error || 'Pro entitlement could not be verified.');
      }

      setDownloadProgress(65);
      const filtered = questions.filter((q) => {
        if (q.subjectId !== selectedSubject.id) return false;
        if (selectedYear !== 'all' && q.year !== selectedYear) return false;
        if (selectedTopic !== 'All' && q.topic !== selectedTopic) return false;
        return true;
      });

      if (filtered.length === 0) {
        throw new Error('No verified questions match that filter yet.');
      }

      const jsonBytes = new Blob([JSON.stringify(filtered)]).size;
      const packId = `pack_${selectedSubject.id}_${selectedYear}_${selectedTopic.replace(/\s+/g, '_')}`;
      const pack: OfflinePack = {
        packId,
        title: `${selectedSubject.name} (${selectedYear === 'all' ? 'All Years' : selectedYear}${
          selectedTopic !== 'All' ? ` · ${selectedTopic}` : ''
        })`,
        examType: selectedSubject.examType,
        subjectId: selectedSubject.id,
        subjectName: selectedSubject.name,
        year: selectedYear,
        topic: selectedTopic !== 'All' ? selectedTopic : undefined,
        questions: filtered,
        downloadedAt: new Date().toISOString(),
        sizeBytes: jsonBytes,
        licenceNote:
          authData.licenceNote || 'Licensed for single-student offline study inside ExamPilot Pro.',
      };

      await saveOfflinePack(pack);
      setDownloadProgress(100);
      setStatusMsg(`Saved "${pack.title}" (${filtered.length} questions) for offline practice.`);
      await refreshLocalState();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloading(false);
    }
  };

  const handleDeletePack = async (packId: string) => {
    await deleteOfflinePack(packId);
    await refreshLocalState();
  };

  const handleManualSync = async () => {
    const count = await syncOfflineQueue();
    await refreshLocalState();
    setStatusMsg(
      count > 0
        ? `Synchronised ${count} offline practice record${count === 1 ? '' : 's'} to cloud.`
        : 'All offline records are already synchronised.'
    );
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const totalPackBytes = packs.reduce((s, p) => s + p.sizeBytes, 0);

  return (
    <div className="space-y-6">
      {/* Storage & Sync Overview */}
      <section className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#1261B5] dark:text-[#FFC928]">
              ExamPilot Pro Offline Engine (IndexedDB Local Database)
            </p>
            <h2 className="mt-1 text-xl font-bold text-[#102A43] dark:text-white">
              Offline Question Packs & Synchronisation
            </h2>
          </div>

          <button
            type="button"
            disabled={!isOnline || pendingCount === 0}
            onClick={handleManualSync}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1261B5] text-white text-xs font-bold disabled:opacity-40"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync Offline Progress ({pendingCount})
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl bg-[#F4F6F9] dark:bg-[#0B192C] p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5" /> Downloaded Content Size
            </div>
            <div className="mt-1 text-lg font-bold tabular-nums">{formatBytes(totalPackBytes)}</div>
          </div>
          <div className="rounded-xl bg-[#F4F6F9] dark:bg-[#0B192C] p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Available Device Storage</div>
            <div className="mt-1 text-lg font-bold tabular-nums">
              {formatBytes(Math.max(0, storage.quotaBytes - storage.usedBytes))}
            </div>
          </div>
          <div className="rounded-xl bg-[#F4F6F9] dark:bg-[#0B192C] p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <CloudUpload className="w-3.5 h-3.5" /> Last Synchronisation
            </div>
            <div className="mt-1 text-sm font-bold tabular-nums">
              {lastSync ? new Date(lastSync).toLocaleString() : 'Up to date'}
            </div>
          </div>
        </div>
      </section>

      {/* Download Builder (Pro Gated) */}
      <section className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
        {!isPro ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#1261B5] text-[#FFC928] flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#102A43] dark:text-white">
                  Offline Question Packs Require ExamPilot Pro
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  Free accounts practise online. Pro subscribers download subjects, topics, and full past papers for zero-data study and auto-sync later.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRequestUpgrade}
              className="px-5 py-2.5 rounded-xl bg-[#FFC928] text-[#102A43] text-xs font-bold whitespace-nowrap shrink-0"
            >
              Upgrade to Pro
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <h3 className="text-base font-bold text-[#102A43] dark:text-white">
              Download New Question Pack
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Subject</label>
                <select
                  value={selectedSubjectId}
                  onChange={(e) => {
                    setSelectedSubjectId(e.target.value);
                    setSelectedTopic('All');
                  }}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3 py-2 text-sm"
                >
                  {ALL_SUBJECTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.examType} · {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Examination Year</label>
                <select
                  value={String(selectedYear)}
                  onChange={(e) =>
                    setSelectedYear(e.target.value === 'all' ? 'all' : Number(e.target.value))
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3 py-2 text-sm tabular-nums"
                >
                  <option value="all">All Available Years</option>
                  {AVAILABLE_EXAM_YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Topic</label>
                <select
                  value={selectedTopic}
                  onChange={(e) => setSelectedTopic(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3 py-2 text-sm"
                >
                  <option value="All">Complete Subject</option>
                  {selectedSubject.topics.map((t) => (
                    <option key={t.id} value={t.name}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {downloading && (
              <div className="space-y-1">
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className="h-full bg-[#1261B5] transition-all"
                    style={{ width: `${downloadProgress}%` }}
                  />
                </div>
                <p className="text-xs text-slate-500">Downloading & encrypting local study pack...</p>
              </div>
            )}

            {statusMsg && (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" /> {statusMsg}
              </div>
            )}
            {errorMsg && (
              <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadPack}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1261B5] hover:bg-[#0F4F94] text-white text-xs font-bold transition-colors"
            >
              <Download className="w-4 h-4" /> Download for Offline Study
            </button>
          </div>
        )}
      </section>

      {/* Saved Offline Packs */}
      <section className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
        <h3 className="text-base font-bold text-[#102A43] dark:text-white mb-4">
          Downloaded Offline Packs ({packs.length})
        </h3>
        {packs.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No offline question packs downloaded on this device yet.
          </p>
        ) : (
          <div className="space-y-3">
            {packs.map((pack) => (
              <div
                key={pack.packId}
                className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <div className="text-sm font-bold text-[#102A43] dark:text-white">
                    {pack.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                    {pack.examType} · {pack.questions.length} questions · {formatBytes(pack.sizeBytes)} · Saved{' '}
                    {new Date(pack.downloadedAt).toLocaleDateString()}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{pack.licenceNote}</div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!isPro}
                    onClick={() => {
                      const subj = getSubjectById(pack.subjectId) || selectedSubject;
                      onStartPractice({
                        mode: 'subject',
                        examType: pack.examType,
                        subject: subj,
                        years: pack.year === 'all' || !pack.year ? [] : [pack.year],
                        topic: pack.topic,
                        questions: pack.questions,
                        isOfflineSession: true,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1261B5] text-white text-xs font-bold disabled:opacity-40"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" /> Practise Offline
                  </button>
                  <button
                    type="button"
                    disabled={!isPro}
                    onClick={() => {
                      const subj = getSubjectById(pack.subjectId) || selectedSubject;
                      onStartPractice({
                        mode: 'mock',
                        examType: pack.examType,
                        subject: subj,
                        years: pack.year === 'all' || !pack.year ? [] : [pack.year],
                        topic: pack.topic,
                        questions: pack.questions,
                        durationMinutes: subj.paper1Minutes,
                        isOfflineSession: true,
                      });
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#FFC928] text-[#102A43] text-xs font-bold disabled:opacity-40"
                  >
                    Offline Mock
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePack(pack.packId)}
                    aria-label="Delete offline pack"
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
