export type ExamType = 'BECE' | 'WASSCE';
export type EducationalLevel = 'JHS' | 'SHS';
export type SubjectCategory = 'Core' | 'Elective' | 'CCP';
export type ThemePreference = 'light' | 'dark' | 'system';
export type SubscriptionPlan = 'free' | 'pro';
export type QuestionType = 'multiple_choice' | 'true_false' | 'short_answer' | 'structured' | 'essay';
export type VerificationStatus = 'draft' | 'under_review' | 'approved' | 'published' | 'archived';
export type ContentOrigin = 'verified_past' | 'teacher_practice';
export type PracticeMode = 'topic' | 'year' | 'subject' | 'random' | 'mock' | 'full_paper';

export interface TopicDefinition {
  id: string;
  name: string;
  subtopics: string[];
}

export interface SubjectDefinition {
  id: string;
  name: string;
  examType: ExamType;
  category: SubjectCategory;
  programmes?: string[];
  description: string;
  topics: TopicDefinition[];
  paper1Minutes: number;
  paper2Minutes: number;
}

export interface ProgrammeDefinition {
  id: string;
  name: string;
  description: string;
  electiveSubjectIds: string[];
}

export interface QuestionRecord {
  id: string;
  examType: ExamType;
  category: SubjectCategory;
  programme?: string;
  subjectId: string;
  subjectName: string;
  year: number;
  paper: string;
  questionNumber: number;
  topic: string;
  subtopic?: string;
  questionType: QuestionType;
  questionText: string;
  diagramUrl?: string;
  diagramType?: 'circuit_ohms' | 'triangle_angles' | 'cell_diagram' | 'supply_demand';
  options?: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  correctAnswer: string;
  explanation: string;
  sourceReference: string;
  licenceInfo?: string;
  contentOrigin: ContentOrigin;
  verificationStatus: VerificationStatus;
  createdBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  photoUrl?: string;
  examCategory: ExamType;
  educationalLevel: EducationalLevel;
  schoolName?: string;
  classLevel?: string;
  programmeId?: string;
  selectedCoreSubjects?: string[];
  selectedElectiveSubjects?: string[];
  preferredTheme: ThemePreference;
  soundEnabled: boolean;
  notificationsEnabled?: boolean;
  subscriptionPlan: SubscriptionPlan;
  subscriptionExpiresAt?: string;
  proEntitlementToken?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PracticeSessionRecord {
  id: string;
  uid: string;
  mode: PracticeMode;
  examType: ExamType;
  subjectId: string;
  subjectName: string;
  programme?: string;
  year?: string;
  topic?: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  accuracy: number;
  durationSeconds: number;
  topicBreakdown?: Record<string, { correct: number; total: number }>;
  source: 'online' | 'offline_sync';
  createdAtMs?: number;
  createdAt?: unknown;
}

export interface BookmarkRecord {
  id: string;
  uid: string;
  questionId: string;
  examType: ExamType;
  subjectName: string;
  year: number;
  topic: string;
  questionPreview?: string;
  note?: string;
  revisionList?: string;
  isDifficult: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OfflinePack {
  packId: string;
  title: string;
  examType: ExamType;
  subjectId: string;
  subjectName: string;
  year?: number | 'all';
  topic?: string;
  questions: QuestionRecord[];
  downloadedAt: string;
  sizeBytes: number;
  licenceNote: string;
}

export interface PaymentRecord {
  id: string;
  uid: string;
  email?: string;
  provider: 'paystack_momo' | 'hubtel_momo' | 'sandbox_momo';
  network?: string;
  phoneLast4?: string;
  amountGhs: number;
  planPeriod: 'monthly' | 'termly' | 'annual';
  reference: string;
  status: 'verified' | 'pending' | 'failed';
  createdAt?: unknown;
}

export interface ErrorReportRecord {
  id: string;
  uid: string;
  questionId: string;
  reason: string;
  status: 'open' | 'reviewed' | 'resolved';
  createdAt?: unknown;
}

export interface AuditLogRecord {
  id: string;
  adminUid: string;
  adminEmail?: string;
  action: string;
  targetId: string;
  summary: string;
  createdAt?: unknown;
}
