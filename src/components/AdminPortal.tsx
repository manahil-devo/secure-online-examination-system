import { useEffect, useState, type FormEvent } from 'react';
import {
  ClipboardList,
  FileCheck2,
  KeyRound,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Plus,
  ScrollText,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import { ApiError, apiRequest } from '../lib/api';
import type {
  AdminExam,
  AdminOverviewData,
  AdminQuestion,
  AdminResultRow,
  AdminStudentRow,
  SecurityLogRow,
  User,
  VulnerabilityRow,
} from '../types';
import { SecurityLabPanel } from './SecurityLabPanel';
import { VulnerabilityReportPanel } from './VulnerabilityReportPanel';

type AdminTab =
  | 'overview'
  | 'exams'
  | 'questions'
  | 'students'
  | 'results'
  | 'logs'
  | 'crypto'
  | 'owasp';

interface AdminPortalProps {
  user: User;
  onLogout: () => void;
}

const NAV_ITEMS: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'exams', label: 'Examinations', icon: ClipboardList },
  { id: 'questions', label: 'MCQ Bank', icon: ListChecks },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'results', label: 'Results', icon: FileCheck2 },
  { id: 'logs', label: 'Security Logs', icon: ScrollText },
  { id: 'crypto', label: 'Crypto & Checks', icon: KeyRound },
  { id: 'owasp', label: 'OWASP Report', icon: ShieldAlert },
];

export function AdminPortal({ user, onLogout }: AdminPortalProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [exams, setExams] = useState<AdminExam[]>([]);
  const [students, setStudents] = useState<AdminStudentRow[]>([]);
  const [results, setResults] = useState<AdminResultRow[]>([]);
  const [logs, setLogs] = useState<SecurityLogRow[]>([]);
  const [logFilter, setLogFilter] = useState<'all' | 'info' | 'warning' | 'critical'>('all');
  const [vulnerabilities, setVulnerabilities] = useState<VulnerabilityRow[]>([]);

  // Exam form state
  const [showExamForm, setShowExamForm] = useState(false);
  const [editingExamId, setEditingExamId] = useState<number | null>(null);
  const [examTitle, setExamTitle] = useState('');
  const [examSubject, setExamSubject] = useState('');
  const [examDuration, setExamDuration] = useState(15);
  const [examMarks, setExamMarks] = useState(10);
  const [examInstructions, setExamInstructions] = useState('');
  const [examStatus, setExamStatus] = useState<'active' | 'inactive'>('active');

  // Question bank state
  const [selectedExamId, setSelectedExamId] = useState<number | null>(null);
  const [questions, setQuestions] = useState<AdminQuestion[]>([]);
  const [editingQuestionId, setEditingQuestionId] = useState<number | null>(null);
  const [qText, setQText] = useState('');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState<'A' | 'B' | 'C' | 'D'>('A');
  const [qMarks, setQMarks] = useState(2);

  // Verified receipt modal
  const [verifiedReceipt, setVerifiedReceipt] = useState<Record<string, unknown> | null>(null);

  async function refreshAll(currentLogFilter = logFilter) {
    setError(null);
    try {
      const [ov, ex, st, rs, lg, vn] = await Promise.all([
        apiRequest<AdminOverviewData>('/api/admin/overview'),
        apiRequest<{ exams: AdminExam[] }>('/api/admin/exams'),
        apiRequest<{ students: AdminStudentRow[] }>('/api/admin/students'),
        apiRequest<{ results: AdminResultRow[] }>('/api/admin/results'),
        apiRequest<{ logs: SecurityLogRow[] }>(
          `/api/admin/security-logs?severity=${currentLogFilter}`
        ),
        apiRequest<{ vulnerabilities: VulnerabilityRow[] }>('/api/admin/vulnerabilities'),
      ]);
      setOverview(ov);
      setExams(ex.exams);
      setStudents(st.students);
      setResults(rs.results);
      setLogs(lg.logs);
      setVulnerabilities(vn.vulnerabilities);

      if (!selectedExamId && ex.exams.length > 0) {
        setSelectedExamId(ex.exams[0].id);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load admin console data.');
    } finally {
      setLoading(false);
    }
  }

  async function loadQuestionsForExam(examId: number) {
    try {
      const res = await apiRequest<{ questions: AdminQuestion[] }>(
        `/api/admin/exams/${examId}/questions`
      );
      setQuestions(res.questions);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load questions.');
    }
  }

  useEffect(() => {
    void refreshAll('all');
  }, []);

  useEffect(() => {
    if (selectedExamId) {
      void loadQuestionsForExam(selectedExamId);
    }
  }, [selectedExamId]);

  function resetExamForm() {
    setEditingExamId(null);
    setExamTitle('');
    setExamSubject('');
    setExamDuration(15);
    setExamMarks(10);
    setExamInstructions('');
    setExamStatus('active');
    setShowExamForm(false);
  }

  function openEditExam(exam: AdminExam) {
    setEditingExamId(exam.id);
    setExamTitle(exam.title);
    setExamSubject(exam.subject);
    setExamDuration(exam.duration);
    setExamMarks(exam.total_marks);
    setExamInstructions(exam.instructions || '');
    setExamStatus(exam.status);
    setShowExamForm(true);
    setTab('exams');
  }

  async function handleSaveExam(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      const payload = {
        title: examTitle,
        subject: examSubject,
        duration: Number(examDuration),
        totalMarks: Number(examMarks),
        instructions: examInstructions,
        status: examStatus,
      };
      if (editingExamId) {
        await apiRequest(`/api/admin/exams/${editingExamId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setFeedback('Examination updated.');
      } else {
        const res = await apiRequest<{ exam: AdminExam }>('/api/admin/exams', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setSelectedExamId(res.exam.id);
        setFeedback('Examination created. Add MCQs in the MCQ Bank tab.');
      }
      resetExamForm();
      await refreshAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save examination.');
    }
  }

  async function handleToggleExamStatus(exam: AdminExam) {
    setError(null);
    try {
      await apiRequest(`/api/admin/exams/${exam.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: exam.title,
          subject: exam.subject,
          duration: exam.duration,
          totalMarks: exam.total_marks,
          instructions: exam.instructions || '',
          status: exam.status === 'active' ? 'inactive' : 'active',
        }),
      });
      await refreshAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update exam status.');
    }
  }

  async function handleDeleteExam(examId: number) {
    setError(null);
    try {
      await apiRequest(`/api/admin/exams/${examId}`, { method: 'DELETE' });
      if (selectedExamId === examId) {
        setSelectedExamId(null);
        setQuestions([]);
      }
      await refreshAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete examination.');
    }
  }

  function resetQuestionForm() {
    setEditingQuestionId(null);
    setQText('');
    setOptA('');
    setOptB('');
    setOptC('');
    setOptD('');
    setCorrectAnswer('A');
    setQMarks(2);
  }

  function openEditQuestion(q: AdminQuestion) {
    setEditingQuestionId(q.id);
    setQText(q.question_text);
    setOptA(q.option_a);
    setOptB(q.option_b);
    setOptC(q.option_c);
    setOptD(q.option_d);
    setCorrectAnswer(q.correct_answer);
    setQMarks(q.marks);
  }

  async function handleSaveQuestion(e: FormEvent) {
    e.preventDefault();
    if (!selectedExamId) return;
    setError(null);
    setFeedback(null);
    try {
      const payload = {
        questionText: qText,
        optionA: optA,
        optionB: optB,
        optionC: optC,
        optionD: optD,
        correctAnswer,
        marks: Number(qMarks),
      };
      if (editingQuestionId) {
        await apiRequest(`/api/admin/questions/${editingQuestionId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setFeedback('Question updated.');
      } else {
        await apiRequest(`/api/admin/exams/${selectedExamId}/questions`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setFeedback('Question added to examination.');
      }
      resetQuestionForm();
      await Promise.all([loadQuestionsForExam(selectedExamId), refreshAll()]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save question.');
    }
  }

  async function handleDeleteQuestion(questionId: number) {
    if (!selectedExamId) return;
    setError(null);
    try {
      await apiRequest(`/api/admin/questions/${questionId}`, { method: 'DELETE' });
      await Promise.all([loadQuestionsForExam(selectedExamId), refreshAll()]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete question.');
    }
  }

  async function handleVerifyReceipt(resultId: number) {
    setError(null);
    try {
      const res = await apiRequest<{ verified: boolean; payload: Record<string, unknown> }>(
        `/api/admin/results/${resultId}/verify-receipt`,
        { method: 'POST' }
      );
      setVerifiedReceipt(res.payload);
      await refreshAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Receipt verification failed.');
    }
  }

  async function handleLogFilterChange(next: 'all' | 'info' | 'warning' | 'critical') {
    setLogFilter(next);
    const res = await apiRequest<{ logs: SecurityLogRow[] }>(
      `/api/admin/security-logs?severity=${next}`
    );
    setLogs(res.logs);
  }

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-[#0F172A] lg:flex">
      {/* Sidebar Navigation */}
      <aside className="border-b border-[#E2E8F0] bg-white lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex h-16 items-center justify-between border-b border-[#E2E8F0] px-6">
          <span className="font-display text-lg font-bold tracking-tight text-[#0F2942] whitespace-nowrap">
            ExamVault
          </span>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#475569] hover:text-[#0F2942] lg:hidden"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>

        <nav className="flex gap-1 overflow-x-auto px-3 py-3 lg:flex-1 lg:flex-col lg:gap-1 lg:overflow-visible">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setError(null);
                  setTab(id);
                }}
                className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0F2942] text-white'
                    : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </nav>

        <div className="hidden border-t border-[#E2E8F0] p-4 lg:block">
          <p className="truncate text-xs font-semibold text-[#0F172A]">{user.name}</p>
          <p className="truncate text-xs text-[#64748B]">{user.email}</p>
          <button
            type="button"
            onClick={onLogout}
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="min-w-0 flex-1">
        <header className="flex h-16 items-center justify-between border-b border-[#E2E8F0] bg-white px-6 lg:px-8">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-[#64748B]">Administrator Console</span>
            <span className="text-[#CBD5E1]">/</span>
            <span className="font-medium text-[#0F172A]">
              {NAV_ITEMS.find((n) => n.id === tab)?.label}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              resetExamForm();
              setShowExamForm(true);
              setTab('exams');
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0F2942] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#163A5C] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New Exam
          </button>
        </header>

        <main className="mx-auto max-w-6xl px-6 py-8 lg:px-8">
          {error && (
            <div role="alert" className="mb-5 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]">
              {error}
            </div>
          )}
          {feedback && (
            <div className="mb-5 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-sm text-[#065F46]">
              {feedback}
            </div>
          )}

          {loading ? (
            <div className="rounded-lg border border-[#E2E8F0] bg-white p-12 text-center text-sm text-[#64748B]">
              Loading administrator console…
            </div>
          ) : tab === 'overview' && overview ? (
            <div className="space-y-8">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
                  Welcome, {user.name}
                </h1>
                <p className="mt-1 text-sm text-[#475569]">
                  Manage examinations, review student performance, monitor audit events, and inspect active security protections.
                </p>
              </div>

              <div className="grid grid-cols-2 border border-[#E2E8F0] bg-white lg:grid-cols-4">
                <div className="border-b border-r border-[#E2E8F0] px-6 py-5 lg:border-b-0">
                  <p className="text-xs font-medium text-[#64748B]">Registered Students</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
                    {overview.metrics.totalStudents}
                  </p>
                </div>
                <div className="border-b border-[#E2E8F0] px-6 py-5 lg:border-b-0 lg:border-r">
                  <p className="text-xs font-medium text-[#64748B]">Examinations</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
                    {overview.metrics.totalExams}{' '}
                    <span className="text-xs font-normal text-[#64748B]">
                      ({overview.metrics.activeExams} active)
                    </span>
                  </p>
                </div>
                <div className="border-r border-[#E2E8F0] px-6 py-5">
                  <p className="text-xs font-medium text-[#64748B]">Submissions Graded</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
                    {overview.metrics.totalSubmissions}
                  </p>
                </div>
                <div className="px-6 py-5">
                  <p className="text-xs font-medium text-[#64748B]">Retested Findings</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#047857]">
                    {overview.metrics.fixedVulns}/{overview.metrics.totalVulns}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <section className="rounded-lg border border-[#E2E8F0] bg-white p-6 lg:col-span-7">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                    <h2 className="font-display text-base font-semibold text-[#0F172A]">
                      Recent Security Events
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab('logs')}
                      className="text-xs font-medium text-[#0F2942] hover:underline"
                    >
                      View all logs
                    </button>
                  </div>
                  <div className="mt-3 divide-y divide-[#E2E8F0]">
                    {logs.slice(0, 6).map((log) => (
                      <div key={log.id} className="flex items-start justify-between gap-4 py-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-mono font-medium text-[#0F172A]">{log.event_type}</p>
                          <p className="mt-0.5 truncate text-[#475569]">{log.description}</p>
                        </div>
                        <span
                          className={`whitespace-nowrap shrink-0 font-medium ${
                            log.severity === 'critical'
                              ? 'text-[#B91C1C]'
                              : log.severity === 'warning'
                              ? 'text-[#B45309]'
                              : 'text-[#047857]'
                          }`}
                        >
                          {log.severity}
                        </span>
                      </div>
                    ))}
                    {logs.length === 0 && (
                      <p className="py-6 text-center text-xs text-[#64748B]">
                        No security events logged yet.
                      </p>
                    )}
                  </div>
                </section>

                <section className="rounded-lg border border-[#E2E8F0] bg-white p-6 lg:col-span-5">
                  <h2 className="border-b border-[#E2E8F0] pb-3 font-display text-base font-semibold text-[#0F172A]">
                    Active Cryptography Summary
                  </h2>
                  <dl className="mt-4 space-y-3 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-[#64748B]">Cipher Mode</dt>
                      <dd className="font-mono font-medium text-[#0F172A]">
                        {overview.encryption.algorithm}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#64748B]">Key Length / IV</dt>
                      <dd className="font-mono text-[#0F172A]">
                        {overview.encryption.keyLengthBits}-bit / {overview.encryption.ivLengthBytes}B IV
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#64748B]">Key Source</dt>
                      <dd className="font-mono text-[#0F172A]">
                        {overview.encryption.keySource}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#64748B]">Key Fingerprint</dt>
                      <dd className="font-mono text-[#0F2942]">
                        {overview.encryption.keyFingerprint}
                      </dd>
                    </div>
                  </dl>
                  <button
                    type="button"
                    onClick={() => setTab('crypto')}
                    className="mt-6 w-full rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#0F2942] hover:bg-[#F1F5F9]"
                  >
                    Open Encryption & Self-Check Lab
                  </button>
                </section>
              </div>
            </div>
          ) : tab === 'exams' ? (
            <div className="space-y-6">
              {showExamForm && (
                <form
                  onSubmit={handleSaveExam}
                  className="rounded-lg border border-[#E2E8F0] bg-white p-6"
                >
                  <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                    {editingExamId ? 'Edit Examination' : 'Create New Examination'}
                  </h2>
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[#0F172A]">Exam Title</label>
                      <input
                        type="text"
                        required
                        value={examTitle}
                        onChange={(e) => setExamTitle(e.target.value)}
                        placeholder="Network Security — Final Term"
                        className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#0F172A]">Subject</label>
                      <input
                        type="text"
                        required
                        value={examSubject}
                        onChange={(e) => setExamSubject(e.target.value)}
                        placeholder="Network Security"
                        className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#0F172A]">
                        Duration (minutes)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={240}
                        required
                        value={examDuration}
                        onChange={(e) => setExamDuration(Number(e.target.value))}
                        className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm font-mono focus:border-[#0F2942] focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#0F172A]">Total Marks</label>
                        <input
                          type="number"
                          min={1}
                          max={1000}
                          required
                          value={examMarks}
                          onChange={(e) => setExamMarks(Number(e.target.value))}
                          className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm font-mono focus:border-[#0F2942] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#0F172A]">Status</label>
                        <select
                          value={examStatus}
                          onChange={(e) => setExamStatus(e.target.value as 'active' | 'inactive')}
                          className="mt-1 w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
                        >
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                        </select>
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#0F172A]">
                        Examination Instructions
                      </label>
                      <textarea
                        rows={3}
                        value={examInstructions}
                        onChange={(e) => setExamInstructions(e.target.value)}
                        placeholder="Provide timing rules and instructions for students."
                        className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="mt-5 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={resetExamForm}
                      className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#475569] hover:bg-[#F1F5F9]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded-md bg-[#0F2942] px-4 py-2 text-xs font-medium text-white hover:bg-[#163A5C]"
                    >
                      {editingExamId ? 'Update Examination' : 'Save Examination'}
                    </button>
                  </div>
                </form>
              )}

              <div className="overflow-x-auto rounded-lg border border-[#E2E8F0] bg-white">
                <table className="w-full min-w-[740px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                      <th className="px-6 py-3.5">Examination</th>
                      <th className="px-6 py-3.5">Subject</th>
                      <th className="px-6 py-3.5 text-right">Duration</th>
                      <th className="px-6 py-3.5 text-right">Questions</th>
                      <th className="px-6 py-3.5 text-right">Marks</th>
                      <th className="px-6 py-3.5">Status</th>
                      <th className="px-6 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {exams.map((exam) => (
                      <tr key={exam.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-6 py-4 font-medium text-[#0F172A]">{exam.title}</td>
                        <td className="px-6 py-4 text-[#475569]">{exam.subject}</td>
                        <td className="px-6 py-4 text-right font-mono tabular-nums text-[#475569]">
                          {exam.duration} min
                        </td>
                        <td className="px-6 py-4 text-right font-mono tabular-nums text-[#475569]">
                          {exam.question_count}
                        </td>
                        <td className="px-6 py-4 text-right font-mono tabular-nums text-[#0F172A]">
                          {exam.total_marks}
                        </td>
                        <td className="px-6 py-4 text-xs font-medium">
                          <span className={exam.status === 'active' ? 'text-[#047857]' : 'text-[#64748B]'}>
                            {exam.status === 'active' ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex items-center gap-3 text-xs font-medium">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedExamId(exam.id);
                                setTab('questions');
                              }}
                              className="text-[#0F2942] hover:underline"
                            >
                              MCQs
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleExamStatus(exam)}
                              className="text-[#475569] hover:text-[#0F2942]"
                            >
                              {exam.status === 'active' ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditExam(exam)}
                              className="text-[#475569] hover:text-[#0F2942]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteExam(exam.id)}
                              aria-label={`Delete ${exam.title}`}
                              className="text-[#64748B] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : tab === 'questions' ? (
            <div className="space-y-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                    MCQ Question Bank
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Correct answers remain hidden on the server and are never exposed to student exam payloads.
                  </p>
                </div>
                <select
                  value={selectedExamId ?? ''}
                  onChange={(e) => setSelectedExamId(Number(e.target.value))}
                  aria-label="Select examination"
                  className="rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F2942] focus:outline-none"
                >
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.title} ({ex.question_count} MCQs)
                    </option>
                  ))}
                </select>
              </div>

              {selectedExamId && (
                <form
                  onSubmit={handleSaveQuestion}
                  className="rounded-lg border border-[#E2E8F0] bg-white p-6"
                >
                  <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                    {editingQuestionId ? 'Edit Question' : 'Add New MCQ'}
                  </h3>
                  <div className="mt-4 space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-[#0F172A]">Question Text</label>
                      <textarea
                        rows={2}
                        required
                        value={qText}
                        onChange={(e) => setQText(e.target.value)}
                        className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-[#0F172A]">Option A</label>
                        <input
                          type="text"
                          required
                          value={optA}
                          onChange={(e) => setOptA(e.target.value)}
                          className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#0F172A]">Option B</label>
                        <input
                          type="text"
                          required
                          value={optB}
                          onChange={(e) => setOptB(e.target.value)}
                          className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#0F172A]">Option C</label>
                        <input
                          type="text"
                          required
                          value={optC}
                          onChange={(e) => setOptC(e.target.value)}
                          className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#0F172A]">Option D</label>
                        <input
                          type="text"
                          required
                          value={optD}
                          onChange={(e) => setOptD(e.target.value)}
                          className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-end gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#0F172A]">
                          Correct Option
                        </label>
                        <select
                          value={correctAnswer}
                          onChange={(e) => setCorrectAnswer(e.target.value as 'A' | 'B' | 'C' | 'D')}
                          className="mt-1 rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
                        >
                          <option value="A">Option A</option>
                          <option value="B">Option B</option>
                          <option value="C">Option C</option>
                          <option value="D">Option D</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#0F172A]">Marks</label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          required
                          value={qMarks}
                          onChange={(e) => setQMarks(Number(e.target.value))}
                          className="mt-1 w-24 rounded-md border border-[#CBD5E1] px-3 py-2 text-sm font-mono focus:border-[#0F2942] focus:outline-none"
                        />
                      </div>
                      <div className="ml-auto flex gap-2">
                        {editingQuestionId && (
                          <button
                            type="button"
                            onClick={resetQuestionForm}
                            className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#475569]"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="submit"
                          className="rounded-md bg-[#0F2942] px-4 py-2 text-xs font-medium text-white hover:bg-[#163A5C]"
                        >
                          {editingQuestionId ? 'Update Question' : 'Add Question'}
                        </button>
                      </div>
                    </div>
                  </div>
                </form>
              )}

              <div className="divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-white">
                {questions.length === 0 ? (
                  <p className="p-8 text-center text-sm text-[#64748B]">
                    No questions added to this examination yet.
                  </p>
                ) : (
                  questions.map((q, idx) => (
                    <div key={q.id} className="p-5">
                      <div className="flex items-start justify-between gap-4">
                        <p className="text-sm font-medium text-[#0F172A]">
                          <span className="mr-2 font-mono text-xs text-[#64748B]">
                            Q{idx + 1}.
                          </span>
                          {q.question_text}
                        </p>
                        <div className="flex items-center gap-3 text-xs shrink-0">
                          <span className="font-mono text-[#64748B]">{q.marks} pts</span>
                          <button
                            type="button"
                            onClick={() => openEditQuestion(q)}
                            className="font-medium text-[#0F2942] hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteQuestion(q.id)}
                            aria-label={`Delete question ${idx + 1}`}
                            className="text-[#64748B] hover:text-[#B91C1C]"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      <div className="mt-3 grid grid-cols-1 gap-1.5 text-xs text-[#475569] sm:grid-cols-2">
                        {(['A', 'B', 'C', 'D'] as const).map((letter) => {
                          const text =
                            letter === 'A'
                              ? q.option_a
                              : letter === 'B'
                              ? q.option_b
                              : letter === 'C'
                              ? q.option_c
                              : q.option_d;
                          const isCorrect = q.correct_answer === letter;
                          return (
                            <p
                              key={letter}
                              className={isCorrect ? 'font-semibold text-[#047857]' : ''}
                            >
                              {letter}. {text} {isCorrect ? '(Correct)' : ''}
                            </p>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : tab === 'students' ? (
            <div className="overflow-x-auto rounded-lg border border-[#E2E8F0] bg-white">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                    <th className="px-6 py-3.5">Student Name</th>
                    <th className="px-6 py-3.5">Email</th>
                    <th className="px-6 py-3.5">Roll ID (AES-256)</th>
                    <th className="px-6 py-3.5 text-right">Exams Taken</th>
                    <th className="px-6 py-3.5 text-right">Avg Score</th>
                    <th className="px-6 py-3.5">Registered</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {students.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-[#64748B]">
                        No students registered yet.
                      </td>
                    </tr>
                  ) : (
                    students.map((st) => (
                      <tr key={st.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-6 py-4 font-medium text-[#0F172A]">{st.name}</td>
                        <td className="px-6 py-4 text-[#475569]">{st.email}</td>
                        <td className="px-6 py-4 font-mono text-xs text-[#0F2942]">{st.rollNo}</td>
                        <td className="px-6 py-4 text-right font-mono tabular-nums text-[#475569]">
                          {st.examsTaken}
                        </td>
                        <td className="px-6 py-4 text-right font-mono tabular-nums text-[#0F172A]">
                          {st.examsTaken > 0 ? `${st.avgPercentage}%` : '—'}
                        </td>
                        <td className="px-6 py-4 font-mono text-xs text-[#64748B]">
                          {new Date(st.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : tab === 'results' ? (
            <div className="overflow-x-auto rounded-lg border border-[#E2E8F0] bg-white">
              <table className="w-full min-w-[740px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                    <th className="px-6 py-3.5">Student</th>
                    <th className="px-6 py-3.5">Examination</th>
                    <th className="px-6 py-3.5 text-right">Marks</th>
                    <th className="px-6 py-3.5 text-right">Percentage</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5 text-right">Integrity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {results.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-[#64748B]">
                        No student examination results recorded yet.
                      </td>
                    </tr>
                  ) : (
                    results.map((r) => (
                      <tr key={r.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-6 py-4">
                          <p className="font-medium text-[#0F172A]">{r.student_name}</p>
                          <p className="text-xs text-[#64748B]">{r.student_email}</p>
                        </td>
                        <td className="px-6 py-4 text-[#475569]">{r.exam_title}</td>
                        <td className="px-6 py-4 text-right font-mono tabular-nums text-[#0F172A]">
                          {r.obtained_marks} / {r.total_marks}
                        </td>
                        <td className="px-6 py-4 text-right font-mono tabular-nums text-[#0F172A]">
                          {r.percentage.toFixed(1)}%
                        </td>
                        <td
                          className={`px-6 py-4 text-xs font-medium ${
                            r.percentage >= 50 ? 'text-[#047857]' : 'text-[#B45309]'
                          }`}
                        >
                          {r.status}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => void handleVerifyReceipt(r.id)}
                            className="text-xs font-medium text-[#0F2942] hover:underline whitespace-nowrap"
                          >
                            Verify Receipt
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : tab === 'logs' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                  Security Audit Logs
                </h2>
                <div className="flex items-center gap-1 rounded-md bg-[#E2E8F0]/70 p-1 text-xs font-medium">
                  {(['all', 'info', 'warning', 'critical'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => void handleLogFilterChange(lvl)}
                      className={`rounded px-3 py-1.5 capitalize transition-colors ${
                        logFilter === lvl
                          ? 'bg-white text-[#0F2942] shadow-sm'
                          : 'text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-[#E2E8F0] bg-white">
                <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] font-medium text-[#64748B]">
                      <th className="px-5 py-3">Timestamp</th>
                      <th className="px-5 py-3">Event Type</th>
                      <th className="px-5 py-3">Severity</th>
                      <th className="px-5 py-3">Actor</th>
                      <th className="px-5 py-3">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {logs.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-6 py-10 text-center text-[#64748B]">
                          No events match this filter.
                        </td>
                      </tr>
                    ) : (
                      logs.map((log) => (
                        <tr key={log.id} className="hover:bg-[#F8FAFC]">
                          <td className="px-5 py-3 font-mono text-[#64748B] whitespace-nowrap">
                            {new Date(log.timestamp + 'Z').toLocaleString()}
                          </td>
                          <td className="px-5 py-3 font-mono font-medium text-[#0F172A] whitespace-nowrap">
                            {log.event_type}
                          </td>
                          <td
                            className={`px-5 py-3 font-medium capitalize whitespace-nowrap ${
                              log.severity === 'critical'
                                ? 'text-[#B91C1C]'
                                : log.severity === 'warning'
                                ? 'text-[#B45309]'
                                : 'text-[#047857]'
                            }`}
                          >
                            {log.severity}
                          </td>
                          <td className="px-5 py-3 text-[#475569] whitespace-nowrap">
                            {log.user_email || 'Anonymous'}
                          </td>
                          <td className="px-5 py-3 text-[#334155]">{log.description}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : tab === 'crypto' ? (
            <SecurityLabPanel initialMeta={overview?.encryption || null} />
          ) : (
            <VulnerabilityReportPanel
              vulnerabilities={vulnerabilities}
              onRefresh={() => refreshAll()}
            />
          )}
        </main>
      </div>

      {/* Verified AES-256-GCM Receipt Modal */}
      {verifiedReceipt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-lg border border-[#E2E8F0] bg-white p-6">
            <h3 className="font-display text-lg font-bold text-[#0F172A]">
              AES-256-GCM Receipt Verified
            </h3>
            <p className="mt-1 text-xs text-[#047857]">
              Authentication tag matched. Decrypted integrity payload:
            </p>
            <pre className="mt-4 overflow-x-auto rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4 font-mono text-xs text-[#0F172A]">
              {JSON.stringify(verifiedReceipt, null, 2)}
            </pre>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setVerifiedReceipt(null)}
                className="rounded-md bg-[#0F2942] px-4 py-2 text-xs font-medium text-white hover:bg-[#163A5C]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
