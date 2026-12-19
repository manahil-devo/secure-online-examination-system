import { useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { ApiError, apiRequest, setSessionCredentials } from '../lib/api';
import type { User } from '../types';

export type AuthMode = 'student-login' | 'student-register' | 'admin-login';

interface AuthViewProps {
  mode: AuthMode;
  adminSetupRequired: boolean;
  onModeChange: (mode: AuthMode) => void;
  onBackHome: () => void;
  onAuthSuccess: (user: User, adminSetupCompleted?: boolean) => void;
}

export function AuthView({
  mode,
  adminSetupRequired,
  onModeChange,
  onBackHome,
  onAuthSuccess,
}: AuthViewProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isAdminSetup = mode === 'admin-login' && adminSetupRequired;

  function resetFeedbackAndSwitch(next: AuthMode) {
    setError(null);
    setPassword('');
    setConfirmPassword('');
    onModeChange(next);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (mode === 'student-register') {
        const res = await apiRequest<{
          token: string;
          csrfToken: string;
          user: User;
        }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name,
            email,
            rollNo: rollNo.trim() || undefined,
            password,
            confirmPassword,
          }),
        });
        setSessionCredentials(res.token, res.csrfToken);
        onAuthSuccess(res.user);
      } else if (isAdminSetup) {
        const res = await apiRequest<{
          token: string;
          csrfToken: string;
          user: User;
        }>('/api/auth/bootstrap-admin', {
          method: 'POST',
          body: JSON.stringify({
            name,
            email,
            password,
            confirmPassword,
          }),
        });
        setSessionCredentials(res.token, res.csrfToken);
        onAuthSuccess(res.user, true);
      } else {
        const res = await apiRequest<{
          token: string;
          csrfToken: string;
          user: User;
        }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            email,
            password,
            expectedRole: mode === 'admin-login' ? 'admin' : 'student',
          }),
        });
        setSessionCredentials(res.token, res.csrfToken);
        onAuthSuccess(res.user);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Could not complete authentication. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-[#0F172A]">
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <button
            type="button"
            onClick={onBackHome}
            className="font-display text-lg font-bold tracking-tight text-[#0F2942] whitespace-nowrap shrink-0"
          >
            ExamVault
          </button>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F2942] transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Home
          </button>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl grid-cols-1 gap-10 px-6 py-12 lg:grid-cols-12 lg:items-start lg:py-16">
        {/* Left Informational Context */}
        <div className="lg:col-span-5">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#0F172A]">
            {isAdminSetup
              ? 'First-Run Admin Setup'
              : mode === 'admin-login'
              ? 'Administrator Portal'
              : mode === 'student-register'
              ? 'Student Registration'
              : 'Student Login'}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#475569]">
            {isAdminSetup
              ? 'No administrator account exists yet. Create the initial administrator credentials below to lock the setup route and open the exam management console.'
              : mode === 'admin-login'
              ? 'Sign in with your administrator credentials to manage examinations, MCQ question banks, student results, audit logs, and OWASP assessments.'
              : mode === 'student-register'
              ? 'Create your student account to attempt timed MCQ examinations. Your password is hashed with bcrypt and your roll identifier is encrypted with AES-256-GCM.'
              : 'Sign in with your registered email and password to view available examinations, resume active sessions, and review your results.'}
          </p>

          <div className="mt-8 divide-y divide-[#E2E8F0] border-y border-[#E2E8F0] text-sm">
            <div className="flex items-start gap-3 py-4">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#047857]" aria-hidden="true" />
              <div>
                <p className="font-medium text-[#0F172A]">In-Memory Session Tokens</p>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Session tokens stay in memory only, expire after 2 hours, and revoke immediately on sign-out.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 py-4">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#0F2942]" aria-hidden="true" />
              <div>
                <p className="font-medium text-[#0F172A]">Strict Role Isolation</p>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Every portal route verifies role privileges on the backend and logs unauthorized attempts.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-6 sm:p-8 lg:col-span-7">
          {/* Segmented Switch */}
          <div className="mb-6 grid grid-cols-3 gap-1 rounded-md bg-[#F1F5F9] p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => resetFeedbackAndSwitch('student-login')}
              className={`rounded px-3 py-2 transition-colors whitespace-nowrap truncate ${
                mode === 'student-login'
                  ? 'bg-white text-[#0F2942] shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Student Login
            </button>
            <button
              type="button"
              onClick={() => resetFeedbackAndSwitch('student-register')}
              className={`rounded px-3 py-2 transition-colors whitespace-nowrap truncate ${
                mode === 'student-register'
                  ? 'bg-white text-[#0F2942] shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => resetFeedbackAndSwitch('admin-login')}
              className={`rounded px-3 py-2 transition-colors whitespace-nowrap truncate ${
                mode === 'admin-login'
                  ? 'bg-white text-[#0F2942] shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Admin Login
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {(mode === 'student-register' || isAdminSetup) && (
              <div>
                <label htmlFor="auth-name" className="block text-sm font-medium text-[#0F172A]">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isAdminSetup ? 'Department Administrator' : 'Ayesha Khan'}
                  className="mt-1.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F2942] focus:outline-none focus:ring-2 focus:ring-[#0F2942]/15"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium text-[#0F172A]">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={mode === 'admin-login' ? 'admin@university.edu' : 'student@university.edu'}
                className="mt-1.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F2942] focus:outline-none focus:ring-2 focus:ring-[#0F2942]/15"
              />
            </div>

            {mode === 'student-register' && (
              <div>
                <label htmlFor="auth-roll" className="block text-sm font-medium text-[#0F172A]">
                  Roll / Registration Number{' '}
                  <span className="font-normal text-[#64748B]">(encrypted at rest)</span>
                </label>
                <input
                  id="auth-roll"
                  type="text"
                  value={rollNo}
                  onChange={(e) => setRollNo(e.target.value)}
                  placeholder="CS-2026-1042 (optional auto-generated)"
                  className="mt-1.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm font-mono text-[#0F172A] placeholder:font-sans placeholder:text-[#94A3B8] focus:border-[#0F2942] focus:outline-none focus:ring-2 focus:ring-[#0F2942]/15"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-password" className="block text-sm font-medium text-[#0F172A]">
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={
                    mode === 'student-register' || isAdminSetup ? 'new-password' : 'current-password'
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    isAdminSetup
                      ? 'Minimum 10 chars with letters & numbers'
                      : mode === 'student-register'
                      ? 'Minimum 8 chars with letters & numbers'
                      : 'Enter your password'
                  }
                  className="w-full rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2.5 pr-11 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F2942] focus:outline-none focus:ring-2 focus:ring-[#0F2942]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1.5 text-[#64748B] hover:text-[#0F172A]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {(mode === 'student-register' || isAdminSetup) && (
              <div>
                <label htmlFor="auth-confirm" className="block text-sm font-medium text-[#0F172A]">
                  Confirm Password
                </label>
                <input
                  id="auth-confirm"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="mt-1.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F2942] focus:outline-none focus:ring-2 focus:ring-[#0F2942]/15"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full rounded-md bg-[#0F2942] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#163A5C] disabled:opacity-60 transition-colors"
            >
              {submitting
                ? 'Verifying…'
                : isAdminSetup
                ? 'Create Administrator Account'
                : mode === 'admin-login'
                ? 'Sign In to Admin Console'
                : mode === 'student-register'
                ? 'Register Student Account'
                : 'Sign In to Student Portal'}
            </button>
          </form>

          {mode === 'student-login' && (
            <p className="mt-5 text-center text-xs text-[#64748B]">
              New student?{' '}
              <button
                type="button"
                onClick={() => resetFeedbackAndSwitch('student-register')}
                className="font-medium text-[#0F2942] hover:underline"
              >
                Create an account
              </button>
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
