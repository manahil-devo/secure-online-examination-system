import { ArrowRight, Lock, ShieldCheck } from 'lucide-react';
import type { PublicOverview } from '../types';

interface LandingPageProps {
  overview: PublicOverview | null;
  onNavigateAuth: (mode: 'student-login' | 'student-register' | 'admin-login') => void;
}

const SECURITY_PILLARS = [
  {
    index: '01',
    title: 'Salted Password Hashing',
    detail:
      'Every student and administrator password is hashed with bcrypt (cost factor 10) before storage. Plaintext credentials are never written to the database.',
  },
  {
    index: '02',
    title: 'AES-256-GCM Encryption',
    detail:
      'Student roll identifiers and finalized examination receipts are protected using authenticated 256-bit AES-GCM encryption with unique 12-byte random IVs.',
  },
  {
    index: '03',
    title: 'CSRF & Session Controls',
    detail:
      'Per-session cryptographically random anti-CSRF tokens guard every mutating API route. Tokens expire after 2 hours and are revoked on sign-out.',
  },
  {
    index: '04',
    title: 'Role-Based Access Control',
    detail:
      'Students cannot invoke administrative endpoints or inspect MCQ answer keys. Every denied request returns HTTP 403 and writes to the audit log.',
  },
  {
    index: '05',
    title: 'Server-Validated Exam Timer',
    detail:
      'Countdown expiration is computed on the server from the SQLite attempt record. Refreshing the page resumes the exact remaining duration.',
  },
  {
    index: '06',
    title: 'Parameterized SQL & Escaping',
    detail:
      'All database operations rely on positional prepared statements to eliminate SQL injection, while React output escaping neutralizes script injection.',
  },
];

export function LandingPage({ overview, onNavigateAuth }: LandingPageProps) {
  const stats = overview?.stats;
  const exams = overview?.exams || [];

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-[#0F172A]">
      {/* Top Bar — Strict 3-Zone Contract */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-[#FFFFFF]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-[#0F2942] whitespace-nowrap shrink-0"
          >
            ExamVault
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]">
            <a
              href="#architecture"
              className="hover:text-[#0F2942] transition-colors whitespace-nowrap shrink-0"
            >
              Architecture
            </a>
            <a
              href="#exams"
              className="hover:text-[#0F2942] transition-colors whitespace-nowrap shrink-0"
            >
              Examinations
            </a>
            <button
              type="button"
              onClick={() => onNavigateAuth('student-register')}
              className="hover:text-[#0F2942] transition-colors whitespace-nowrap shrink-0"
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => onNavigateAuth('admin-login')}
              className="hover:text-[#0F2942] transition-colors whitespace-nowrap shrink-0"
            >
              Admin Portal
            </button>
          </nav>

          <button
            type="button"
            onClick={() => onNavigateAuth('student-login')}
            className="px-4 py-2 text-sm font-medium text-white bg-[#0F2942] rounded-md hover:bg-[#163A5C] transition-colors whitespace-nowrap shrink-0"
          >
            Student Login
          </button>
        </div>
      </header>

      {/* Hero Split Section */}
      <main id="top">
        <section className="mx-auto max-w-6xl px-6 pt-12 pb-16 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-sm font-medium text-[#475569]">
                Cyber Security Final-Term Project
              </p>
              <h1 className="mt-3 font-display text-[clamp(2.25rem,3.6vw,3.25rem)] font-bold leading-[1.1] tracking-tight text-[#0F172A]">
                Secure Online Examination System
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#475569]">
                A hardened examination platform engineered with separate student and
                administrator portals, bcrypt password hashing, AES-256-GCM field
                encryption, anti-CSRF validation, server-side countdown timers, and
                real-time security audit logging.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigateAuth('student-register')}
                  className="inline-flex items-center gap-2 rounded-md bg-[#0F2942] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#163A5C] transition-colors whitespace-nowrap shrink-0"
                >
                  Create Student Account
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateAuth('admin-login')}
                  className="inline-flex items-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-5 py-2.5 text-sm font-medium text-[#0F2942] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap shrink-0"
                >
                  Administrator Login
                </button>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                <span>Role-Based Access Control</span>
                <span aria-hidden="true">·</span>
                <span>SQLite Prepared Statements</span>
                <span aria-hidden="true">·</span>
                <span>OWASP Assessment Log</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[280px] overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#E2E8F0]">
                <img
                  src="/src/assets/images/hero_exam_hall_1797678162417.jpg"
                  alt="Modern university examination hall with students completing secure digital assessments"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F2942]/80 via-[#0F2942]/30 to-transparent px-6 py-5">
                  <p className="text-sm font-medium text-white">
                    Protected Academic Assessment Environment
                  </p>
                  <p className="mt-0.5 text-xs text-slate-200">
                    Server-enforced timing, isolated portals, and automatic grading
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width 4-column summary strip */}
          <div className="mt-12 grid grid-cols-2 border-y border-[#E2E8F0] bg-white md:grid-cols-4">
            <div className="border-b border-r border-[#E2E8F0] px-6 py-5 md:border-b-0">
              <p className="text-xs font-medium text-[#64748B]">Active Examinations</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
                {stats ? stats.activeExamCount : '—'}
              </p>
            </div>
            <div className="border-b border-[#E2E8F0] px-6 py-5 md:border-b-0 md:border-r">
              <p className="text-xs font-medium text-[#64748B]">MCQ Question Bank</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
                {stats ? stats.questionCount : '—'}
              </p>
            </div>
            <div className="border-r border-[#E2E8F0] px-6 py-5">
              <p className="text-xs font-medium text-[#64748B]">Registered Students</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
                {stats ? stats.studentCount : '—'}
              </p>
            </div>
            <div className="px-6 py-5">
              <p className="text-xs font-medium text-[#64748B]">Findings Retested</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#047857]">
                {stats ? `${stats.fixedVulns}/${stats.totalVulns}` : '—'}
              </p>
            </div>
          </div>
        </section>

        {/* Security Architecture Section */}
        <section id="architecture" className="border-t border-[#E2E8F0] bg-white py-16 lg:py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
                  Built to defend against real web threats
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#475569]">
                  Every core requirement from the project specification is enforced on
                  the backend rather than simulated in browser UI. Administrators can
                  inspect encryption metadata, review audit logs, and track vulnerability
                  retesting in one workspace.
                </p>

                <div className="mt-6 overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#0F2942]">
                  <img
                    src="/src/assets/images/security_architecture_panel_1797678161705.jpg"
                    alt="Layered cryptographic vault architecture diagram"
                    referrerPolicy="no-referrer"
                    className="aspect-[4/3] w-full object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                </div>
              </div>

              <div className="divide-y divide-[#E2E8F0] border-y border-[#E2E8F0] lg:col-span-7">
                {SECURITY_PILLARS.map((item) => (
                  <div key={item.index} className="py-5 first:pt-4 last:pb-4">
                    <div className="flex items-baseline gap-4">
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#64748B]">
                        {item.index}.
                      </span>
                      <div>
                        <h3 className="font-display text-base font-semibold text-[#0F172A]">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-sm leading-relaxed text-[#475569]">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Available Exams Preview */}
        <section id="exams" className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
                Available Examinations
              </h2>
              <p className="mt-2 text-sm text-[#475569]">
                Sign in or register as a student to launch timed MCQ assessments with
                instant server-side grading.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateAuth('student-login')}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#0F2942] hover:underline whitespace-nowrap shrink-0"
            >
              Open Student Portal
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-8 overflow-x-auto rounded-lg border border-[#E2E8F0] bg-white">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="px-6 py-3.5">Examination</th>
                  <th className="px-6 py-3.5">Subject</th>
                  <th className="px-6 py-3.5 text-right">Questions</th>
                  <th className="px-6 py-3.5 text-right">Duration</th>
                  <th className="px-6 py-3.5 text-right">Total Marks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {exams.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-[#64748B]">
                      No active examinations published yet.
                    </td>
                  </tr>
                ) : (
                  exams.map((exam) => (
                    <tr key={exam.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="px-6 py-4 font-medium text-[#0F172A]">
                        {exam.title}
                      </td>
                      <td className="px-6 py-4 text-[#475569]">{exam.subject}</td>
                      <td className="px-6 py-4 text-right font-mono tabular-nums text-[#475569]">
                        {exam.question_count}
                      </td>
                      <td className="px-6 py-4 text-right font-mono tabular-nums text-[#475569]">
                        {exam.duration} min
                      </td>
                      <td className="px-6 py-4 text-right font-mono tabular-nums text-[#0F172A]">
                        {exam.total_marks}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 py-8 text-xs text-[#64748B] sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#0F2942]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              ExamVault
            </span>
            <span>Design and Implementation of a Secure Online Examination System</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => onNavigateAuth('student-register')}
              className="hover:text-[#0F2942] transition-colors"
            >
              Student Register
            </button>
            <button
              type="button"
              onClick={() => onNavigateAuth('student-login')}
              className="hover:text-[#0F2942] transition-colors"
            >
              Student Login
            </button>
            <button
              type="button"
              onClick={() => onNavigateAuth('admin-login')}
              className="inline-flex items-center gap-1 hover:text-[#0F2942] transition-colors"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Admin
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
