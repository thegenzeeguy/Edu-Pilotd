import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Flag,
  Plus,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { ALL_SUBJECTS, AVAILABLE_EXAM_YEARS, WASSCE_PROGRAMMES } from '../data/curriculum';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AuditLogRecord,
  ContentOrigin,
  ErrorReportRecord,
  PaymentRecord,
  QuestionRecord,
  VerificationStatus,
} from '../types';

const CSV_TEMPLATE = [
  'exam_type,programme,subject_id,year,paper,question_number,topic,subtopic,question_text,option_a,option_b,option_c,option_d,correct_answer,explanation,source,licence,origin',
  'WASSCE,General Science,wassce-physics,2024,Paper 1,14,Electricity,Ohm\'s Law,"Calculate the resistance of a wire carrying 2 A under 10 V.",2 Ω,5 Ω,8 Ω,20 Ω,B,"Using R = V / I = 10 / 2 = 5 Ω.",WAEC WASSCE Archive (2024),Authorised educational licence,verified_past',
].join('\n');

export const AdminPortalView: React.FC = () => {
  const { user, isAdmin, questions } = useAuth();
  const [adminTab, setAdminTab] = useState<'questions' | 'import' | 'reports' | 'payments' | 'audit'>('questions');

  // Filter & edit state
  const [yearFilter, setYearFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [reports, setReports] = useState<ErrorReportRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);

  // New Question Form
  const [qExam, setQExam] = useState<'BECE' | 'WASSCE'>('WASSCE');
  const [qProg, setQProg] = useState('General Science');
  const [qSubjectId, setQSubjectId] = useState('wassce-physics');
  const [qYear, setQYear] = useState(2024);
  const [qPaper, setQPaper] = useState('Paper 1');
  const [qNum, setQNum] = useState(1);
  const [qTopic, setQTopic] = useState('Electricity');
  const [qSubtopic, setQSubtopic] = useState('');
  const [qText, setQText] = useState('');
  const [qOptA, setQOptA] = useState('');
  const [qOptB, setQOptB] = useState('');
  const [qOptC, setQOptC] = useState('');
  const [qOptD, setQOptD] = useState('');
  const [qAnswer, setQAnswer] = useState('A');
  const [qExplanation, setQExplanation] = useState('');
  const [qSource, setQSource] = useState('');
  const [qLicence, setQLicence] = useState('Authorised educational archive');
  const [qOrigin, setQOrigin] = useState<ContentOrigin>('verified_past');
  const [qStatus, setQStatus] = useState<VerificationStatus>('published');
  const [feedback, setFeedback] = useState<string | null>(null);

  // CSV Import state
  const [csvText, setCsvText] = useState('');
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [parsedPreview, setParsedPreview] = useState<QuestionRecord[]>([]);

  useEffect(() => {
    if (!isAdmin) return;
    const u1 = onSnapshot(
      query(collection(db, 'errorReports'), orderBy('createdAt', 'desc')),
      (snap) => setReports(snap.docs.map((d) => ({ ...(d.data() as ErrorReportRecord), id: d.id }))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'errorReports')
    );
    const u2 = onSnapshot(
      query(collection(db, 'payments'), orderBy('createdAt', 'desc')),
      (snap) => setPayments(snap.docs.map((d) => ({ ...(d.data() as PaymentRecord), id: d.id }))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'payments')
    );
    const u3 = onSnapshot(
      query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc')),
      (snap) => setAuditLogs(snap.docs.map((d) => ({ ...(d.data() as AuditLogRecord), id: d.id }))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'auditLogs')
    );
    return () => {
      u1();
      u2();
      u3();
    };
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-8 text-center">
        <ShieldCheck className="w-8 h-8 text-slate-400 mx-auto" />
        <h2 className="mt-3 text-lg font-bold">Administrator Access Required</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Only verified ExamPilot curriculum administrators can publish questions, review error reports, and view payment logs.
        </p>
      </div>
    );
  }

  const logAudit = async (action: string, targetId: string, summary: string) => {
    if (!user) return;
    const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    await setDoc(doc(db, 'auditLogs', logId), {
      id: logId,
      adminUid: user.uid,
      adminEmail: user.email || '',
      action,
      targetId,
      summary: summary.slice(0, 500),
      createdAt: serverTimestamp(),
    });
  };

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const subj = ALL_SUBJECTS.find((s) => s.id === qSubjectId) || ALL_SUBJECTS[0];
    if (!qYear || qYear < 1990 || qYear > 2035) {
      setFeedback('Examination year is mandatory (1990–2035).');
      return;
    }

    const qId = `q_${subj.id}_${qYear}_p${qPaper.replace(/\D/g, '') || '1'}_n${qNum}_${Date.now().toString(36)}`.replace(
      /[^a-zA-Z0-9_-]/g,
      '_'
    );

    await setDoc(doc(db, 'questions', qId), {
      id: qId,
      examType: qExam,
      category: subj.category,
      programme: qExam === 'WASSCE' && subj.category === 'Elective' ? qProg : '',
      subjectId: subj.id,
      subjectName: subj.name,
      year: Number(qYear),
      paper: qPaper,
      questionNumber: Number(qNum),
      topic: qTopic.trim() || 'General',
      subtopic: qSubtopic.trim(),
      questionType: 'multiple_choice',
      questionText: qText.trim(),
      options: { A: qOptA.trim(), B: qOptB.trim(), C: qOptC.trim(), D: qOptD.trim() },
      correctAnswer: qAnswer,
      explanation: qExplanation.trim(),
      sourceReference: qSource.trim() || `ExamPilot ${qExam} Archive (${qYear})`,
      licenceInfo: qLicence.trim(),
      contentOrigin: qOrigin,
      verificationStatus: qStatus,
      createdBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await logAudit('CREATE_QUESTION', qId, `${qExam} ${qYear} ${subj.name} Q${qNum} (${qStatus})`);
    setFeedback(`Question saved with status "${qStatus}".`);
    setQText('');
    setQOptA('');
    setQOptB('');
    setQOptC('');
    setQOptD('');
    setQExplanation('');
  };

  const updateQuestionStatus = async (q: QuestionRecord, nextStatus: VerificationStatus) => {
    if (!user) return;
    // Only Firestore-stored docs can be updated; if seed question, write override doc
    await setDoc(doc(db, 'questions', q.id), {
      id: q.id,
      examType: q.examType,
      category: q.category,
      programme: q.programme || '',
      subjectId: q.subjectId,
      subjectName: q.subjectName,
      year: q.year,
      paper: q.paper,
      questionNumber: q.questionNumber,
      topic: q.topic,
      subtopic: q.subtopic || '',
      questionType: q.questionType,
      questionText: q.questionText,
      options: q.options || { A: '', B: '', C: '', D: '' },
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
      sourceReference: q.sourceReference,
      licenceInfo: q.licenceInfo || '',
      contentOrigin: q.contentOrigin,
      verificationStatus: nextStatus,
      createdBy: q.createdBy || user.uid,
      createdAt: q.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAudit('UPDATE_STATUS', q.id, `Changed ${q.id} status to ${nextStatus}`);
    setFeedback(`Updated question ${q.id} to ${nextStatus}.`);
  };

  const parseCsvLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const handleValidateCsv = () => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      setCsvErrors(['Provide a CSV header row plus at least one question row.']);
      return;
    }

    const errs: string[] = [];
    const parsed: QuestionRecord[] = [];
    const existingKeys = new Set(
      questions.map((q) => `${q.subjectId}:${q.year}:${q.paper}:${q.questionNumber}`)
    );

    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      if (cols.length < 15) {
        errs.push(`Row ${i + 1}: Expected at least 15 comma-separated columns.`);
        continue;
      }
      const [
        exam_type,
        programme,
        subject_id,
        yearStr,
        paper,
        qNumStr,
        topic,
        subtopic,
        qTextCol,
        optA,
        optB,
        optC,
        optD,
        correct,
        explanation,
        source,
        licence,
        origin,
      ] = cols;

      const yearNum = Number(yearStr);
      if (!yearStr || Number.isNaN(yearNum) || yearNum < 1990 || yearNum > 2035) {
        errs.push(`Row ${i + 1}: Missing or invalid examination year ("${yearStr}").`);
        continue;
      }

      const subj = ALL_SUBJECTS.find((s) => s.id === subject_id);
      if (!subj) {
        errs.push(`Row ${i + 1}: Unknown subject_id "${subject_id}".`);
        continue;
      }

      const qNumVal = Number(qNumStr) || i;
      const dupKey = `${subj.id}:${yearNum}:${paper}:${qNumVal}`;
      if (existingKeys.has(dupKey)) {
        errs.push(`Row ${i + 1}: Duplicate question detected (${dupKey}).`);
        continue;
      }
      existingKeys.add(dupKey);

      parsed.push({
        id: `csv_${subj.id}_${yearNum}_n${qNumVal}_${Date.now().toString(36)}_${i}`,
        examType: exam_type === 'BECE' ? 'BECE' : 'WASSCE',
        category: subj.category,
        programme: programme || '',
        subjectId: subj.id,
        subjectName: subj.name,
        year: yearNum,
        paper: paper || 'Paper 1',
        questionNumber: qNumVal,
        topic: topic || 'General',
        subtopic: subtopic || '',
        questionType: 'multiple_choice',
        questionText: qTextCol,
        options: { A: optA, B: optB, C: optC, D: optD },
        correctAnswer: correct || 'A',
        explanation: explanation || 'Verified explanation pending.',
        sourceReference: source || `Imported ${exam_type} ${yearNum}`,
        licenceInfo: licence || 'Authorised import',
        contentOrigin: origin === 'teacher_practice' ? 'teacher_practice' : 'verified_past',
        verificationStatus: 'under_review', // Never auto-publish unverified records
      });
    }

    setCsvErrors(errs);
    setParsedPreview(parsed);
  };

  const handleImportValidated = async () => {
    if (!user || parsedPreview.length === 0) return;
    for (const item of parsedPreview) {
      await setDoc(doc(db, 'questions', item.id), {
        ...item,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await logAudit(
      'BULK_IMPORT',
      'questions',
      `Imported ${parsedPreview.length} questions as under_review`
    );
    setFeedback(`Imported ${parsedPreview.length} questions into Under Review queue.`);
    setParsedPreview([]);
    setCsvText('');
  };

  const downloadTemplate = () => {
    const blob = new Blob([CSV_TEMPLATE], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'exampilot-bulk-question-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredQuestions = questions.filter((q) => {
    if (yearFilter !== 'All' && q.year !== Number(yearFilter)) return false;
    if (statusFilter !== 'All' && q.verificationStatus !== statusFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#1261B5] dark:text-[#FFC928]">
              ExamPilot Curriculum Administration
            </p>
            <h2 className="mt-1 text-xl font-bold text-[#102A43] dark:text-white">
              Question Bank, Approvals & Platform Operations
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#F4F6F9] dark:bg-[#0B192C]">
            {(
              [
                { id: 'questions', label: 'Questions & Review' },
                { id: 'import', label: 'Bulk CSV Upload' },
                { id: 'reports', label: `Error Reports (${reports.length})` },
                { id: 'payments', label: `Payments (${payments.length})` },
                { id: 'audit', label: 'Audit Trail' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setAdminTab(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  adminTab === t.id
                    ? 'bg-[#1261B5] text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-4 py-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {feedback}
        </div>
      )}

      {adminTab === 'questions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Add Question Form */}
          <form
            onSubmit={handleCreateQuestion}
            className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-5 space-y-3.5 shadow-sm"
          >
            <h3 className="text-base font-bold flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#1261B5] dark:text-[#FFC928]" />
              Add Past or Practice Question
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Exam Type</label>
                <select
                  value={qExam}
                  onChange={(e) => setQExam(e.target.value as 'BECE' | 'WASSCE')}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-2 text-xs"
                >
                  <option value="BECE">BECE</option>
                  <option value="WASSCE">WASSCE</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Year (Mandatory)</label>
                <input
                  type="number"
                  min={1990}
                  max={2035}
                  required
                  value={qYear}
                  onChange={(e) => setQYear(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-2 text-xs tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1">Subject</label>
              <select
                value={qSubjectId}
                onChange={(e) => setQSubjectId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-2 text-xs"
              >
                {ALL_SUBJECTS.filter((s) => s.examType === qExam).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.category})
                  </option>
                ))}
              </select>
            </div>

            {qExam === 'WASSCE' && (
              <div>
                <label className="block text-[11px] font-semibold mb-1">Programme (if Elective)</label>
                <select
                  value={qProg}
                  onChange={(e) => setQProg(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-2 text-xs"
                >
                  {WASSCE_PROGRAMMES.map((p) => (
                    <option key={p.id} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Paper</label>
                <input
                  type="text"
                  value={qPaper}
                  onChange={(e) => setQPaper(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Q. No.</label>
                <input
                  type="number"
                  min={1}
                  value={qNum}
                  onChange={(e) => setQNum(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Status</label>
                <select
                  value={qStatus}
                  onChange={(e) => setQStatus(e.target.value as VerificationStatus)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-2 text-xs"
                >
                  <option value="draft">Draft</option>
                  <option value="under_review">Under Review</option>
                  <option value="approved">Approved</option>
                  <option value="published">Published</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Topic (e.g. Electricity)"
                value={qTopic}
                onChange={(e) => setQTopic(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Subtopic"
                value={qSubtopic}
                onChange={(e) => setQSubtopic(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-2 text-xs"
              />
            </div>

            <textarea
              rows={2}
              required
              placeholder="Question text..."
              value={qText}
              onChange={(e) => setQText(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-2 text-xs"
            />

            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="Option A" value={qOptA} onChange={(e) => setQOptA(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-1.5 text-xs" />
              <input required placeholder="Option B" value={qOptB} onChange={(e) => setQOptB(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-1.5 text-xs" />
              <input required placeholder="Option C" value={qOptC} onChange={(e) => setQOptC(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-1.5 text-xs" />
              <input required placeholder="Option D" value={qOptD} onChange={(e) => setQOptD(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-1.5 text-xs" />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select value={qAnswer} onChange={(e) => setQAnswer(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-2 text-xs">
                <option value="A">Correct: A</option>
                <option value="B">Correct: B</option>
                <option value="C">Correct: C</option>
                <option value="D">Correct: D</option>
              </select>
              <select value={qOrigin} onChange={(e) => setQOrigin(e.target.value as ContentOrigin)} className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-2 text-xs">
                <option value="verified_past">Verified Past Question</option>
                <option value="teacher_practice">Teacher Practice Item</option>
              </select>
            </div>

            <textarea
              rows={2}
              required
              placeholder="Step-by-step verified explanation..."
              value={qExplanation}
              onChange={(e) => setQExplanation(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="Source reference" value={qSource} onChange={(e) => setQSource(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-1.5 text-xs" />
              <input placeholder="Licence info" value={qLicence} onChange={(e) => setQLicence(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-1.5 text-xs" />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#1261B5] text-white text-xs font-bold hover:bg-[#0F4F94]"
            >
              Save Question to Library
            </button>
          </form>

          {/* Question Review & Approval List */}
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold">
                Question Library ({filteredQuestions.length})
              </h3>
              <div className="flex items-center gap-2">
                <select
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-1.5 text-xs tabular-nums"
                >
                  <option value="All">All Years</option>
                  {AVAILABLE_EXAM_YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-1.5 text-xs"
                >
                  <option value="All">All Statuses</option>
                  <option value="draft">Draft</option>
                  <option value="under_review">Under Review</option>
                  <option value="approved">Approved</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>

            <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
              {filteredQuestions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#1261B5] dark:text-[#FFC928] tabular-nums">
                      {q.examType} {q.year} · {q.subjectName} · {q.paper} Q{q.questionNumber} · [{q.verificationStatus}]
                    </div>
                    <p className="mt-1 text-xs text-[#102A43] dark:text-slate-200 line-clamp-2">
                      {q.questionText}
                    </p>
                  </div>
                  <select
                    value={q.verificationStatus}
                    onChange={(e) => updateQuestionStatus(q, e.target.value as VerificationStatus)}
                    className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-1.5 text-xs font-semibold shrink-0"
                  >
                    <option value="draft">Draft</option>
                    <option value="under_review">Under Review</option>
                    <option value="approved">Approved</option>
                    <option value="published">Published</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {adminTab === 'import' && (
        <section className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-[#1261B5] dark:text-[#FFC928]" />
                Bulk CSV / Excel Question Import
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Validates mandatory examination years, detects duplicates, and stages records as Under Review before publishing.
              </p>
            </div>
            <button
              type="button"
              onClick={downloadTemplate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" /> Download CSV Template
            </button>
          </div>

          <textarea
            rows={6}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={CSV_TEMPLATE}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] p-3.5 font-mono text-xs"
          />

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleValidateCsv}
              className="px-4 py-2 rounded-xl bg-[#EAF3FF] dark:bg-[#0B192C] text-[#1261B5] dark:text-[#FFC928] text-xs font-bold"
            >
              Validate CSV Rows
            </button>
            {parsedPreview.length > 0 && (
              <button
                type="button"
                onClick={handleImportValidated}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1261B5] text-white text-xs font-bold"
              >
                <Upload className="w-3.5 h-3.5" /> Import {parsedPreview.length} Validated Questions
              </button>
            )}
          </div>

          {csvErrors.length > 0 && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 p-4 space-y-1 text-xs text-red-700 dark:text-red-300">
              {csvErrors.map((err, i) => (
                <div key={i}>{err}</div>
              ))}
            </div>
          )}
        </section>
      )}

      {adminTab === 'reports' && (
        <section className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-3">
          <h3 className="text-base font-bold flex items-center gap-2">
            <Flag className="w-4 h-4 text-[#1261B5] dark:text-[#FFC928]" /> Reported Question Errors
          </h3>
          {reports.length === 0 ? (
            <p className="text-sm text-slate-500">No student error reports submitted.</p>
          ) : (
            reports.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-bold">{r.questionId} · [{r.status}]</div>
                  <p className="text-sm mt-1">{r.reason}</p>
                </div>
                <select
                  value={r.status}
                  onChange={async (e) => {
                    await updateDoc(doc(db, 'errorReports', r.id), { status: e.target.value });
                    await logAudit('UPDATE_REPORT', r.id, `Marked report ${r.id} as ${e.target.value}`);
                  }}
                  className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-2.5 py-1.5 text-xs"
                >
                  <option value="open">Open</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            ))
          )}
        </section>
      )}

      {adminTab === 'payments' && (
        <section className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-3">
          <h3 className="text-base font-bold">Pro Subscriptions & Mobile Money Payments</h3>
          {payments.length === 0 ? (
            <p className="text-sm text-slate-500">No payment transactions recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                    <th className="py-2 pr-4">Reference</th>
                    <th className="py-2 pr-4">User</th>
                    <th className="py-2 pr-4">Plan</th>
                    <th className="py-2 pr-4">Network</th>
                    <th className="py-2 pr-4">Amount</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-4 font-mono">{p.reference}</td>
                      <td className="py-2.5 pr-4">{p.email || p.uid}</td>
                      <td className="py-2.5 pr-4 capitalize">{p.planPeriod}</td>
                      <td className="py-2.5 pr-4">{p.network || p.provider}</td>
                      <td className="py-2.5 pr-4 font-bold">GH₵ {p.amountGhs}</td>
                      <td className="py-2.5 capitalize">{p.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {adminTab === 'audit' && (
        <section className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-3">
          <h3 className="text-base font-bold">Content Edit Audit Trail</h3>
          {auditLogs.length === 0 ? (
            <p className="text-sm text-slate-500">No audit entries logged yet.</p>
          ) : (
            auditLogs.map((l) => (
              <div key={l.id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 text-xs">
                <span className="font-bold text-[#1261B5] dark:text-[#FFC928]">{l.action}</span> · {l.summary} ({l.adminEmail})
              </div>
            ))
          )}
        </section>
      )}
    </div>
  );
};
