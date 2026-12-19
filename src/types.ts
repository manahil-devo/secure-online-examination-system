export type UserRole = 'student' | 'admin';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  rollNo: string;
  hasEncryptedRollNo: boolean;
  createdAt: string;
}

export interface PublicExamPreview {
  id: number;
  title: string;
  subject: string;
  duration: number;
  total_marks: number;
  question_count: number;
}

export interface PublicOverview {
  adminSetupRequired: boolean;
  stats: {
    activeExamCount: number;
    questionCount: number;
    studentCount: number;
    fixedVulns: number;
    totalVulns: number;
  };
  exams: PublicExamPreview[];
}

export interface StudentExamItem {
  id: number;
  title: string;
  subject: string;
  duration: number;
  total_marks: number;
  instructions: string;
  status: 'active' | 'inactive';
  created_at: string;
  question_count: number;
  active_attempt_id: number | null;
  active_expires_at: string | null;
  latest_result_id: number | null;
  latest_percentage: number | null;
}

export interface StudentQuestion {
  id: number;
  exam_id: number;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  marks: number;
}

export interface AdminQuestion extends StudentQuestion {
  correct_answer: 'A' | 'B' | 'C' | 'D';
}

export interface ExamAttemptSession {
  attempt: {
    id: number;
    startedAt: string;
    expiresAt: string;
    remainingSeconds: number;
    draftAnswers: Record<string, string>;
  };
  exam: {
    id: number;
    title: string;
    subject: string;
    duration: number;
    total_marks: number;
    instructions: string;
    status: string;
  };
  questions: StudentQuestion[];
}

export interface ResultSummary {
  id: number;
  exam_id: number;
  obtained_marks: number;
  total_marks: number;
  percentage: number;
  status: string;
  submitted_at: string;
  exam_title: string;
  subject: string;
}

export interface AdminResultRow extends ResultSummary {
  student_name: string;
  student_email: string;
  hasEncryptedReceipt: boolean;
}

export interface ResultAnswerDetail {
  question_id: number;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: 'A' | 'B' | 'C' | 'D';
  marks: number;
  selected_answer: 'A' | 'B' | 'C' | 'D' | '';
}

export interface AdminExam {
  id: number;
  title: string;
  subject: string;
  duration: number;
  total_marks: number;
  instructions: string;
  status: 'active' | 'inactive';
  created_at: string;
  question_count: number;
  computed_marks: number;
  submission_count: number;
}

export interface AdminStudentRow {
  id: number;
  name: string;
  email: string;
  rollNo: string;
  hasCiphertext: boolean;
  createdAt: string;
  examsTaken: number;
  avgPercentage: number;
}

export interface SecurityLogRow {
  id: number;
  user_id: number | null;
  event_type: string;
  severity: 'info' | 'warning' | 'critical';
  description: string;
  ip_address: string;
  timestamp: string;
  user_email: string | null;
  user_role: string | null;
}

export interface VulnerabilityRow {
  id: number;
  title: string;
  category: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  impact: string;
  remediation: string;
  status: 'Open' | 'In Progress' | 'Fixed & Retested';
  retest_result: string;
  updated_at: string;
}

export interface EncryptionMeta {
  algorithm: string;
  keyLengthBits: number;
  ivLengthBytes: number;
  authTagLengthBytes: number;
  keySource: 'environment' | 'ephemeral-memory';
  keyFingerprint: string;
}

export interface AdminOverviewData {
  metrics: {
    totalStudents: number;
    totalExams: number;
    activeExams: number;
    totalQuestions: number;
    totalSubmissions: number;
    averageScore: number;
    totalLogs: number;
    warningLogs: number;
    fixedVulns: number;
    totalVulns: number;
  };
  encryption: EncryptionMeta;
}

export interface SelfCheckResponse {
  checkedAt: string;
  headersApplied: Record<string, string>;
  checks: Array<{
    name: string;
    passed: boolean;
    detail: string;
  }>;
}
