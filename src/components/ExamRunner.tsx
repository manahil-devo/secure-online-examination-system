import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, Lock } from 'lucide-react';
import { ApiError, apiRequest } from '../lib/api';
import type { ExamAttemptSession } from '../types';

interface ExamRunnerProps {
  session: ExamAttemptSession;
  onSubmitted: (result?: Record<string, unknown>) => void;
  onExitToDashboard: () => void;
}

function formatTimer(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function ExamRunner({ session, onSubmitted, onExitToDashboard }: ExamRunnerProps) {
  const { attempt, exam, questions } = session;
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>(attempt.draftAnswers || {});
  const [remainingSeconds, setRemainingSeconds] = useState(attempt.remainingSeconds);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [error, setError] = useState<string | null>(null);

  const answersRef = useRef(answers);
  answersRef.current = answers;
  const submittedRef = useRef(false);

  const performSubmit = useCallback(
    async (isAuto = false) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      setError(null);
      try {
        const res = await apiRequest<{
          expired: boolean;
          result: Record<string, unknown>;
        }>(`/api/student/attempts/${attempt.id}/submit`, {
          method: 'POST',
          body: JSON.stringify({ answers: answersRef.current }),
        });
        setShowConfirmModal(false);
        onSubmitted(res.result);
      } catch (err) {
        submittedRef.current = false;
        setSubmitting(false);
        if (err instanceof ApiError && err.status === 409) {
          onSubmitted();
          return;
        }
        setError(
          isAuto
            ? 'Time expired and automatic submission encountered an error. Retrying…'
            : err instanceof ApiError
            ? err.message
            : 'Could not submit examination.'
        );
      }
    },
    [attempt.id, onSubmitted]
  );

  // Authoritative countdown anchored to server-provided expiresAt timestamp
  useEffect(() => {
    const expiryMs = Date.parse(attempt.expiresAt);
    const interval = window.setInterval(() => {
      const next = Math.max(0, Math.floor((expiryMs - Date.now()) / 1000));
      setRemainingSeconds(next);
      if (next <= 0) {
        window.clearInterval(interval);
        void performSubmit(true);
      }
    }, 500);

    return () => window.clearInterval(interval);
  }, [attempt.expiresAt, performSubmit]);

  async function saveDraftToServer(updated: Record<string, string>) {
    setSaveState('saving');
    try {
      const res = await apiRequest<{ remainingSeconds: number }>(
        `/api/student/attempts/${attempt.id}/draft`,
        {
          method: 'PATCH',
          body: JSON.stringify({ answers: updated }),
        }
      );
      setRemainingSeconds(res.remainingSeconds);
      setSaveState('saved');
    } catch {
      setSaveState('idle');
    }
  }

  function handleSelectOption(questionId: number, optionLetter: 'A' | 'B' | 'C' | 'D') {
    const updated = { ...answers, [String(questionId)]: optionLetter };
    setAnswers(updated);
    void saveDraftToServer(updated);
  }

  const currentQuestion = questions[currentIndex];
  const answeredCount = questions.filter((q) => Boolean(answers[String(q.id)])).length;
  const isTimeLow = remainingSeconds <= 60;

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-[#0F172A]">
      {/* Locked Exam Header */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-6">
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-bold text-[#0F2942]">
              {exam.title}
            </p>
            <p className="truncate text-xs text-[#64748B]">
              {exam.subject} · {answeredCount} of {questions.length} answered
              {saveState === 'saving'
                ? ' · Saving…'
                : saveState === 'saved'
                ? ' · Draft saved'
                : ''}
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div
              className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 font-mono text-sm font-semibold tabular-nums ${
                isTimeLow
                  ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                  : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#0F2942]'
              }`}
              aria-live="polite"
            >
              <Clock className="h-4 w-4" aria-hidden="true" />
              {formatTimer(remainingSeconds)}
            </div>
            <button
              type="button"
              onClick={() => setShowConfirmModal(true)}
              className="rounded-md bg-[#0F2942] px-4 py-2 text-xs font-medium text-white hover:bg-[#163A5C] transition-colors whitespace-nowrap shrink-0"
            >
              Submit Exam
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-6 py-8 lg:grid-cols-12">
        {/* Question Canvas */}
        <section className="lg:col-span-8">
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
            >
              {error}
            </div>
          )}

          <div className="rounded-lg border border-[#E2E8F0] bg-white p-6 sm:p-8">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4 text-xs text-[#64748B]">
              <span className="font-mono font-medium text-[#0F2942]">
                Question {currentIndex + 1} of {questions.length}
              </span>
              <span className="font-mono tabular-nums">{currentQuestion.marks} marks</span>
            </div>

            <h2 className="mt-5 font-display text-lg font-semibold leading-snug text-[#0F172A]">
              {currentQuestion.question_text}
            </h2>

            <div className="mt-6 space-y-3">
              {(
                [
                  ['A', currentQuestion.option_a],
                  ['B', currentQuestion.option_b],
                  ['C', currentQuestion.option_c],
                  ['D', currentQuestion.option_d],
                ] as const
              ).map(([letter, text]) => {
                const selected = answers[String(currentQuestion.id)] === letter;
                return (
                  <button
                    key={letter}
                    type="button"
                    onClick={() => handleSelectOption(currentQuestion.id, letter)}
                    className={`flex w-full items-start gap-3.5 rounded-md border px-4 py-3.5 text-left text-sm transition-colors ${
                      selected
                        ? 'border-[#0F2942] bg-[#F1F5F9] text-[#0F172A]'
                        : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded font-mono text-xs font-semibold ${
                        selected
                          ? 'bg-[#0F2942] text-white'
                          : 'border border-[#CBD5E1] bg-white text-[#475569]'
                      }`}
                    >
                      {letter}
                    </span>
                    <span className="leading-relaxed">{text}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-8 flex items-center justify-between border-t border-[#E2E8F0] pt-5">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </button>

              {currentIndex < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))
                  }
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#0F2942] px-4 py-2 text-xs font-medium text-white hover:bg-[#163A5C]"
                >
                  Next Question
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowConfirmModal(true)}
                  className="rounded-md bg-[#047857] px-4 py-2 text-xs font-medium text-white hover:bg-[#065F46]"
                >
                  Review & Submit
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Navigator Sidebar */}
        <aside className="lg:col-span-4">
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-6">
            <h3 className="font-display text-sm font-semibold text-[#0F172A]">
              Question Navigator
            </h3>
            <p className="mt-1 text-xs text-[#64748B]">
              Jump directly between questions. Answered questions are highlighted.
            </p>

            <div className="mt-4 grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const isAnswered = Boolean(answers[String(q.id)]);
                const isCurrent = idx === currentIndex;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={`h-10 rounded-md border font-mono text-xs font-semibold tabular-nums transition-colors ${
                      isCurrent
                        ? 'border-[#0F2942] bg-[#0F2942] text-white'
                        : isAnswered
                        ? 'border-[#047857]/40 bg-[#ECFDF5] text-[#047857]'
                        : 'border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 border-t border-[#E2E8F0] pt-4 text-xs text-[#64748B]">
              <p className="inline-flex items-center gap-1.5 font-medium text-[#0F172A]">
                <Lock className="h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
                Server-Validated Timer
              </p>
              <p className="mt-1 leading-relaxed">
                This session expires at{' '}
                <span className="font-mono text-[#0F172A]">
                  {new Date(attempt.expiresAt).toLocaleTimeString()}
                </span>
                . Leaving temporarily will not pause the countdown.
              </p>
              <button
                type="button"
                onClick={onExitToDashboard}
                className="mt-4 text-xs font-medium text-[#475569] hover:text-[#0F2942] underline"
              >
                Return to dashboard (timer continues)
              </button>
            </div>
          </div>
        </aside>
      </main>

      {/* Final Submission Confirmation Modal */}
      {showConfirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-submit-title"
        >
          <div className="w-full max-w-md rounded-lg border border-[#E2E8F0] bg-white p-6">
            <h3
              id="confirm-submit-title"
              className="font-display text-lg font-bold text-[#0F172A]"
            >
              Confirm Final Submission
            </h3>
            <p className="mt-2 text-sm text-[#475569]">
              You have answered{' '}
              <strong className="font-mono text-[#0F172A]">{answeredCount}</strong> of{' '}
              <strong className="font-mono text-[#0F172A]">{questions.length}</strong>{' '}
              questions. Once submitted, answers are graded automatically on the server and
              cannot be changed.
            </p>

            {answeredCount < questions.length && (
              <p className="mt-3 rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
                {questions.length - answeredCount} question(s) remain unanswered.
              </p>
            )}

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowConfirmModal(false)}
                className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#475569] hover:bg-[#F1F5F9]"
              >
                Keep Reviewing
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void performSubmit(false)}
                className="rounded-md bg-[#0F2942] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A5C] disabled:opacity-60"
              >
                {submitting ? 'Submitting…' : 'Submit Answers'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
