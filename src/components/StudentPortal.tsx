import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Clock, FileText, Lock, XCircle } from 'lucide-react';
import { ApiError, apiRequest, getCsrfTokenPreview } from '../lib/api';
import type {
  ExamAttemptSession,
  ResultAnswerDetail,
  ResultSummary,
  StudentExamItem,
  User,
} from '../types';
import { ExamRunner } from './ExamRunner';

interface StudentPortalProps {
  user: User;
  onLogout: () => void;
}

export function StudentPortal({ user, onLogout }: StudentPortalProps) {
  const [tab, setTab] = useState<'exams' | 'history'>('exams');
  const [exams, setExams] = useState<StudentExamItem[]>([]);
  const [results, setResults] = useState<ResultSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeSession, setActiveSession] = useState<ExamAttemptSession | null>(null);
  const [preExam, setPreExam] = useState<StudentExamItem | null>(null);
  const [startingExamId, setStartingExamId] = useState<number | null>(null);

  const [selectedResult, setSelectedResult] = useState<{
    result: ResultSummary & { hasEncryptedReceipt?: boolean };
    answers: ResultAnswerDetail[];
  } | null>(null);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [examRes, resultRes] = await Promise.all([
        apiRequest<{ exams: StudentExamItem[] }>('/api/student/exams'),
        apiRequest<{ results: ResultSummary[] }>('/api/student/results'),
      ]);
      setExams(examRes.exams);
      setResults(resultRes.results);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  async function handleLaunchExam(examId: number) {
    setStartingExamId(examId);
    setError(null);
    try {
      const session = await apiRequest<ExamAttemptSession>(`/api/student/exams/${examId}/start`, {
        method: 'POST',
      });
      setPreExam(null);
      setActiveSession(session);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not start examination.');
      await loadData();
    } finally {
      setStartingExamId(null);
    }
  }

  async function handleViewResult(resultId: number) {
    setError(null);
    try {
      const detail = await apiRequest<{
        result: ResultSummary & { hasEncryptedReceipt?: boolean };
        answerBreakdown: ResultAnswerDetail[];
      }>(`/api/student/results/${resultId}`);
      setSelectedResult({
        result: detail.result,
        answers: detail.answerBreakdown,
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to open result details.');
    }
  }

  if (activeSession) {
    return (
      <ExamRunner
        session={activeSession}
        onSubmitted={(result) => {
          setActiveSession(null);
          void loadData();
          if (result && typeof result.id === 'number') {
            void handleViewResult(result.id);
          } else {
            setTab('history');
          }
        }}
        onExitToDashboard={() => {
          setActiveSession(null);
          void loadData();
        }}
      />
    );
  }

  const averageScore =
    results.length > 0
      ? Math.round((results.reduce((sum, r) => sum + r.percentage, 0) / results.length) * 10) / 10
      : 0;

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-[#0F172A]">
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6">
          <span className="font-display text-lg font-bold tracking-tight text-[#0F2942] whitespace-nowrap shrink-0">
            ExamVault
          </span>

          <nav className="flex items-center gap-6 text-sm font-medium text-[#475569]">
            <button
              type="button"
              onClick={() => {
                setSelectedResult(null);
                setPreExam(null);
                setTab('exams');
              }}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                tab === 'exams' && !selectedResult && !preExam
                  ? 'text-[#0F2942] underline underline-offset-8 decoration-2'
                  : 'hover:text-[#0F2942]'
              }`}
            >
              Examinations
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedResult(null);
                setPreExam(null);
                setTab('history');
              }}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                tab === 'history' && !selectedResult && !preExam
                  ? 'text-[#0F2942] underline underline-offset-8 decoration-2'
                  : 'hover:text-[#0F2942]'
              }`}
            >
              Result History
            </button>
          </nav>

          <button
            type="button"
            onClick={onLogout}
            className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap shrink-0"
          >
            Sign Out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        {error && (
          <div
            role="alert"
            className="mb-6 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
          >
            {error}
          </div>
        )}

        {/* Result Detail View */}
        {selectedResult ? (
          <div>
            <button
              type="button"
              onClick={() => {
                setSelectedResult(null);
                setTab('history');
              }}
              className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F2942]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Result History
            </button>

            <div className="rounded-lg border border-[#E2E8F0] bg-white p-6 sm:p-8">
              <div className="flex flex-col justify-between gap-4 border-b border-[#E2E8F0] pb-6 sm:flex-row sm:items-end">
                <div>
                  <p className="text-xs font-medium text-[#64748B]">
                    {selectedResult.result.subject} · Submitted{' '}
                    {new Date(selectedResult.result.submitted_at).toLocaleString()}
                  </p>
                  <h1 className="mt-1 font-display text-2xl font-bold text-[#0F172A]">
                    {selectedResult.result.exam_title}
                  </h1>
                  <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#047857]">
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    Result receipt signed & encrypted with AES-256-GCM on server
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <p className="text-xs font-medium text-[#64748B]">Final Score</p>
                  <p className="font-mono text-3xl font-semibold tabular-nums text-[#0F2942]">
                    {selectedResult.result.obtained_marks} / {selectedResult.result.total_marks}
                  </p>
                  <p
                    className={`mt-1 text-sm font-medium ${
                      selectedResult.result.percentage >= 50
                        ? 'text-[#047857]'
                        : 'text-[#B45309]'
                    }`}
                  >
                    {selectedResult.result.percentage.toFixed(1)}% · {selectedResult.result.status}
                  </p>
                </div>
              </div>

              <div className="mt-6 divide-y divide-[#E2E8F0]">
                {selectedResult.answers.map((item, idx) => {
                  const isCorrect =
                    item.selected_answer && item.selected_answer === item.correct_answer;
                  const optionMap: Record<string, string> = {
                    A: item.option_a,
                    B: item.option_b,
                    C: item.option_c,
                    D: item.option_d,
                  };
                  return (
                    <div key={item.question_id} className="py-5">
                      <div className="flex items-start justify-between gap-4">
                        <p className="text-sm font-medium text-[#0F172A]">
                          <span className="mr-2 font-mono text-xs text-[#64748B]">
                            Q{idx + 1}.
                          </span>
                          {item.question_text}
                        </p>
                        <span
                          className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-xs font-medium ${
                            isCorrect ? 'text-[#047857]' : 'text-[#B91C1C]'
                          }`}
                        >
                          {isCorrect ? (
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <XCircle className="h-4 w-4" aria-hidden="true" />
                          )}
                          {isCorrect ? `+${item.marks} pts` : `0 / ${item.marks} pts`}
                        </span>
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-x-6 gap-y-1 text-xs text-[#475569]">
                        <span>
                          Your answer:{' '}
                          <strong className="text-[#0F172A]">
                            {item.selected_answer
                              ? `${item.selected_answer} — ${optionMap[item.selected_answer]}`
                              : 'Not answered'}
                          </strong>
                        </span>
                        {!isCorrect && (
                          <span>
                            Correct answer:{' '}
                            <strong className="text-[#047857]">
                              {item.correct_answer} — {optionMap[item.correct_answer]}
                            </strong>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : preExam ? (
          <div>
            <button
              type="button"
              onClick={() => setPreExam(null)}
              className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F2942]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Available Examinations
            </button>

            <div className="max-w-2xl rounded-lg border border-[#E2E8F0] bg-white p-6 sm:p-8">
              <p className="text-xs font-medium text-[#64748B]">{preExam.subject}</p>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#0F172A]">
                {preExam.title}
              </h1>

              <div className="mt-6 grid grid-cols-3 border-y border-[#E2E8F0] py-4 text-sm">
                <div>
                  <p className="text-xs text-[#64748B]">Questions</p>
                  <p className="mt-0.5 font-mono font-semibold tabular-nums text-[#0F172A]">
                    {preExam.question_count}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Duration</p>
                  <p className="mt-0.5 font-mono font-semibold tabular-nums text-[#0F172A]">
                    {preExam.duration} minutes
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Total Marks</p>
                  <p className="mt-0.5 font-mono font-semibold tabular-nums text-[#0F172A]">
                    {preExam.total_marks}
                  </p>
                </div>
              </div>

              <div className="mt-6">
                <h2 className="font-display text-sm font-semibold text-[#0F172A]">
                  Examination Instructions
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                  {preExam.instructions ||
                    'Answer all multiple-choice questions carefully. The server enforces your remaining examination time automatically.'}
                </p>
                <ul className="mt-4 space-y-2 text-xs text-[#475569]">
                  <li>• Refreshing your browser does not reset or extend the countdown timer.</li>
                  <li>• Selected options auto-save to the server as draft answers.</li>
                  <li>• When the timer reaches 00:00, your attempt submits automatically.</li>
                </ul>
              </div>

              <div className="mt-8 flex items-center gap-3">
                <button
                  type="button"
                  disabled={startingExamId === preExam.id}
                  onClick={() => void handleLaunchExam(preExam.id)}
                  className="rounded-md bg-[#0F2942] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#163A5C] disabled:opacity-60 transition-colors"
                >
                  {startingExamId === preExam.id
                    ? 'Starting Session…'
                    : preExam.active_attempt_id
                    ? 'Resume Examination'
                    : 'Start Examination Now'}
                </button>
                <button
                  type="button"
                  onClick={() => setPreExam(null)}
                  className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-medium text-[#475569] hover:bg-[#F1F5F9]"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Welcome & Profile Header */}
            <div className="flex flex-col justify-between gap-4 border-b border-[#E2E8F0] pb-6 md:flex-row md:items-end">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
                  Welcome, {user.name}
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                  <span>{user.email}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">ID: {user.rollNo || 'Pending'}</span>
                  <span aria-hidden="true">·</span>
                  <span>CSRF Token: {getCsrfTokenPreview()}</span>
                </div>
              </div>
            </div>

            {/* Summary KPI Strip */}
            <div className="mt-6 grid grid-cols-3 border border-[#E2E8F0] bg-white">
              <div className="border-r border-[#E2E8F0] px-6 py-4">
                <p className="text-xs font-medium text-[#64748B]">Available Exams</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
                  {exams.length}
                </p>
              </div>
              <div className="border-r border-[#E2E8F0] px-6 py-4">
                <p className="text-xs font-medium text-[#64748B]">Completed Attempts</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
                  {results.length}
                </p>
              </div>
              <div className="px-6 py-4">
                <p className="text-xs font-medium text-[#64748B]">Average Score</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0F2942]">
                  {results.length > 0 ? `${averageScore}%` : '—'}
                </p>
              </div>
            </div>

            {/* Main Content */}
            {loading ? (
              <div className="mt-8 rounded-lg border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
                Loading your examination workspace…
              </div>
            ) : tab === 'exams' ? (
              <section className="mt-8">
                <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                  Available Examinations
                </h2>
                <div className="mt-4 overflow-x-auto rounded-lg border border-[#E2E8F0] bg-white">
                  <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                        <th className="px-6 py-3.5">Examination</th>
                        <th className="px-6 py-3.5">Subject</th>
                        <th className="px-6 py-3.5 text-right">Duration</th>
                        <th className="px-6 py-3.5 text-right">Total Marks</th>
                        <th className="px-6 py-3.5 text-right">Status</th>
                        <th className="px-6 py-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {exams.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-6 py-10 text-center text-[#64748B]">
                            No examinations are currently active. Check back when your administrator publishes an exam.
                          </td>
                        </tr>
                      ) : (
                        exams.map((exam) => (
                          <tr key={exam.id} className="hover:bg-[#F8FAFC] transition-colors">
                            <td className="px-6 py-4">
                              <p className="font-medium text-[#0F172A]">{exam.title}</p>
                              <p className="text-xs text-[#64748B]">
                                {exam.question_count} MCQ questions
                              </p>
                            </td>
                            <td className="px-6 py-4 text-[#475569]">{exam.subject}</td>
                            <td className="px-6 py-4 text-right font-mono tabular-nums text-[#475569]">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                                {exam.duration} min
                              </span>
                            </td>
                            <td className="px-6 py-4 text-right font-mono tabular-nums text-[#0F172A]">
                              {exam.total_marks}
                            </td>
                            <td className="px-6 py-4 text-right text-xs font-medium">
                              {exam.active_attempt_id ? (
                                <span className="text-[#B45309]">In Progress</span>
                              ) : exam.latest_result_id ? (
                                <span className="text-[#047857]">
                                  Completed ({Number(exam.latest_percentage).toFixed(0)}%)
                                </span>
                              ) : (
                                <span className="text-[#475569]">Ready</span>
                              )}
                            </td>
                            <td className="px-6 py-4 text-right">
                              <button
                                type="button"
                                disabled={exam.question_count === 0}
                                onClick={() => setPreExam(exam)}
                                className="rounded-md bg-[#0F2942] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#163A5C] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                              >
                                {exam.active_attempt_id ? 'Resume Exam' : 'Start Exam'}
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : (
              <section className="mt-8">
                <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                  Previous Examination Results
                </h2>
                <div className="mt-4 overflow-x-auto rounded-lg border border-[#E2E8F0] bg-white">
                  <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                        <th className="px-6 py-3.5">Examination</th>
                        <th className="px-6 py-3.5">Subject</th>
                        <th className="px-6 py-3.5 text-right">Marks</th>
                        <th className="px-6 py-3.5 text-right">Percentage</th>
                        <th className="px-6 py-3.5">Status</th>
                        <th className="px-6 py-3.5">Submitted</th>
                        <th className="px-6 py-3.5 text-right">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {results.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-6 py-10 text-center text-[#64748B]">
                            You have not submitted any examinations yet. Open the Examinations tab to begin your first attempt.
                          </td>
                        </tr>
                      ) : (
                        results.map((r) => (
                          <tr key={r.id} className="hover:bg-[#F8FAFC] transition-colors">
                            <td className="px-6 py-4 font-medium text-[#0F172A]">
                              {r.exam_title}
                            </td>
                            <td className="px-6 py-4 text-[#475569]">{r.subject}</td>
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
                            <td className="px-6 py-4 font-mono text-xs text-[#64748B]">
                              {new Date(r.submitted_at).toLocaleDateString()}
                            </td>
                            <td className="px-6 py-4 text-right">
                              <button
                                type="button"
                                onClick={() => void handleViewResult(r.id)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#0F2942] hover:underline whitespace-nowrap shrink-0"
                              >
                                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                                Review
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
