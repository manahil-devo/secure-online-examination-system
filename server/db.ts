import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const INSTANCE_DIR = path.resolve(process.cwd(), 'instance');
if (!fs.existsSync(INSTANCE_DIR)) {
  fs.mkdirSync(INSTANCE_DIR, { recursive: true });
}

const DB_PATH = path.resolve(INSTANCE_DIR, 'examination.db');
if (!DB_PATH.startsWith(INSTANCE_DIR + path.sep)) {
  throw new Error('Resolved database path escapes instance directory.');
}

export const db = new DatabaseSync(DB_PATH);

export function initDatabase() {
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('student', 'admin')),
      encrypted_roll_no TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      csrf_token TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS exams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      subject TEXT NOT NULL,
      duration INTEGER NOT NULL CHECK(duration >= 1 AND duration <= 240),
      total_marks INTEGER NOT NULL CHECK(total_marks >= 1),
      instructions TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exam_id INTEGER NOT NULL,
      question_text TEXT NOT NULL,
      option_a TEXT NOT NULL,
      option_b TEXT NOT NULL,
      option_c TEXT NOT NULL,
      option_d TEXT NOT NULL,
      correct_answer TEXT NOT NULL CHECK(correct_answer IN ('A', 'B', 'C', 'D')),
      marks INTEGER NOT NULL DEFAULT 1 CHECK(marks >= 1 AND marks <= 100),
      FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS exam_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      exam_id INTEGER NOT NULL,
      started_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      submitted_at TEXT,
      status TEXT NOT NULL DEFAULT 'in_progress' CHECK(status IN ('in_progress', 'submitted', 'expired')),
      draft_answers_json TEXT NOT NULL DEFAULT '{}',
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      exam_id INTEGER NOT NULL,
      attempt_id INTEGER,
      obtained_marks INTEGER NOT NULL,
      total_marks INTEGER NOT NULL,
      percentage REAL NOT NULL,
      encrypted_receipt TEXT,
      status TEXT NOT NULL DEFAULT 'Passed',
      submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
      FOREIGN KEY (attempt_id) REFERENCES exam_attempts(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS answers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      result_id INTEGER NOT NULL,
      question_id INTEGER NOT NULL,
      selected_answer TEXT NOT NULL CHECK(selected_answer IN ('A', 'B', 'C', 'D', '')),
      FOREIGN KEY (result_id) REFERENCES results(id) ON DELETE CASCADE,
      FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS security_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      event_type TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'info' CHECK(severity IN ('info', 'warning', 'critical')),
      description TEXT NOT NULL,
      ip_address TEXT NOT NULL DEFAULT 'local',
      timestamp TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS vulnerabilities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      severity TEXT NOT NULL CHECK(severity IN ('Low', 'Medium', 'High', 'Critical')),
      impact TEXT NOT NULL,
      remediation TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Open' CHECK(status IN ('Open', 'In Progress', 'Fixed & Retested')),
      retest_result TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedInitialExamsAndChecklist();
}

function seedInitialExamsAndChecklist() {
  const examCountRow = db.prepare('SELECT COUNT(*) as count FROM exams').get() as { count: number };
  if (examCountRow.count === 0) {
    const insertExam = db.prepare(`
      INSERT INTO exams (title, subject, duration, total_marks, instructions, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const insertQuestion = db.prepare(`
      INSERT INTO questions (exam_id, question_text, option_a, option_b, option_c, option_d, correct_answer, marks)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const exam1 = insertExam.run(
      'Cyber Security Fundamentals — Midterm',
      'Cyber Security',
      15,
      10,
      'Read each multiple-choice question carefully. The countdown timer is validated on the server and cannot be extended by refreshing the browser. When time expires, your saved answers are submitted automatically.',
      'active'
    );
    const e1Id = Number(exam1.lastInsertRowid);

    const q1List: Array<[string, string, string, string, string, 'A' | 'B' | 'C' | 'D', number]> = [
      [
        'Which technique is the primary defense against SQL Injection attacks in relational database applications?',
        'Client-side JavaScript form validation',
        'Parameterized prepared statements / ORM queries',
        'Hiding database error messages in HTML comments',
        'Base64-encoding SQL strings before concatenation',
        'B',
        2,
      ],
      [
        'What is the main advantage of bcrypt over plain SHA-256 for storing user passwords?',
        'bcrypt is reversible so admins can recover forgotten passwords',
        'bcrypt produces shorter output strings for faster indexing',
        'bcrypt is intentionally slow with a per-user salt and tunable cost factor',
        'bcrypt eliminates the need for HTTPS encryption',
        'C',
        2,
      ],
      [
        'Which cryptographic mode provides both confidentiality and integrity verification (AEAD) with an authentication tag?',
        'AES-ECB',
        'AES-256-GCM',
        'DES-CBC',
        'RC4 stream cipher',
        'B',
        2,
      ],
      [
        'What prevents Cross-Site Request Forgery (CSRF) attacks on state-changing HTTP endpoints?',
        'Validating a unique unpredictable anti-CSRF token and Origin header on the server',
        'Disabling CSS animations in the login form',
        'Storing user passwords in sessionStorage',
        'Using HTTP GET requests for account deletion',
        'A',
        2,
      ],
      [
        'In Role-Based Access Control (RBAC), where must authorization checks ALWAYS be enforced?',
        'Only by hiding admin menu buttons in React/HTML',
        'Only inside browser localStorage flags',
        'On the backend server for every protected API route and resource',
        'Inside the page footer disclaimer',
        'C',
        2,
      ],
    ];
    for (const q of q1List) {
      insertQuestion.run(e1Id, q[0], q[1], q[2], q[3], q[4], q[5], q[6]);
    }

    const exam2 = insertExam.run(
      'Web Application Security & OWASP Top 10',
      'Application Security',
      12,
      8,
      'This assessment evaluates OWASP Top 10 risks, session security, HTTP response headers, and vulnerability remediation workflows. Select one answer per question before submitting.',
      'active'
    );
    const e2Id = Number(exam2.lastInsertRowid);

    const q2List: Array<[string, string, string, string, string, 'A' | 'B' | 'C' | 'D', number]> = [
      [
        'Which HTTP response header stops browsers from MIME-sniffing a response away from the declared Content-Type?',
        'X-Content-Type-Options: nosniff',
        'Cache-Control: public',
        'Access-Control-Allow-Origin: *',
        'Accept-Encoding: gzip',
        'A',
        2,
      ],
      [
        'Why should user-submitted content never be injected directly into innerHTML or dangerouslySetInnerHTML?',
        'It slows down database indexing',
        'It enables Stored or Reflected Cross-Site Scripting (XSS) attacks',
        'It increases bcrypt memory usage',
        'It automatically disables SQLite foreign keys',
        'B',
        2,
      ],
      [
        'Which server behavior stops a student from tampering with total marks or extending an exam timer?',
        'Sending correct answers in a hidden HTML input field',
        'Storing the countdown start time only in a browser cookie',
        'Validating timer expiry and grading strictly on the server against stored answer keys',
        'Allowing students to submit pre-calculated percentage values in JSON',
        'C',
        2,
      ],
      [
        'During an authorized OWASP ZAP security assessment, what is the final step after applying a vulnerability fix?',
        'Deleting all security audit logs',
        'Retesting the application to confirm the vulnerability is no longer reproducible',
        'Turning off input validation rules',
        'Disabling session expiration timeouts',
        'B',
        2,
      ],
    ];
    for (const q of q2List) {
      insertQuestion.run(e2Id, q[0], q[1], q[2], q[3], q[4], q[5], q[6]);
    }
  }

  const vulnCountRow = db.prepare('SELECT COUNT(*) as count FROM vulnerabilities').get() as { count: number };
  if (vulnCountRow.count === 0) {
    const insertVuln = db.prepare(`
      INSERT INTO vulnerabilities (title, category, severity, impact, remediation, status, retest_result)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const items: Array<[string, string, 'Low' | 'Medium' | 'High' | 'Critical', string, string, 'Open' | 'In Progress' | 'Fixed & Retested', string]> = [
      [
        'Missing Content-Security-Policy & Security Headers',
        'Security Misconfiguration',
        'Medium',
        'Without CSP, X-Content-Type-Options, and Referrer-Policy headers, browsers allow looser script execution and MIME sniffing.',
        'Applied strict response header middleware on every Express route including CSP, nosniff, Referrer-Policy, and Permissions-Policy.',
        'Fixed & Retested',
        'Verified via live endpoint header probe: all protective headers returned on API and HTML responses.',
      ],
      [
        'SQL Injection via Concatenated Query Strings',
        'Injection (OWASP A03)',
        'Critical',
        'Attackers could bypass login authentication or dump exams, correct answers, and user tables.',
        'Replaced all dynamic SQL logic with 100% parameterized SQLite prepared statements using positional ? placeholders.',
        'Fixed & Retested',
        'Tested payloads such as \' OR \'1\'=\'1 in login and search inputs; queries treat input strictly as literal strings.',
      ],
      [
        'Cross-Site Request Forgery on Exam & Admin Mutations',
        'CSRF',
        'High',
        'A malicious site could trigger unauthorized exam creation, deletions, or answer submissions using an active session.',
        'Implemented per-session cryptographically random anti-CSRF tokens verified via timing-safe comparison on every POST/PUT/PATCH/DELETE route.',
        'Fixed & Retested',
        'Mutating requests without a valid X-CSRF-Token header return HTTP 403 and log a security warning event.',
      ],
      [
        'Broken Access Control on Admin Endpoints',
        'Access Control (OWASP A01)',
        'Critical',
        'Authenticated students could access question answer keys, student lists, or modify exam marks.',
        'Added server-side requireRole("admin") guards on all management endpoints and stripped correct_answer from student exam payloads.',
        'Fixed & Retested',
        'Student bearer token requests to /api/admin/* consistently return HTTP 403 Forbidden and generate audit log entries.',
      ],
      [
        'Client-Side Timer & Mark Manipulation',
        'Business Logic',
        'High',
        'Students could pause/refresh browser timers to gain extra exam time or forge higher obtained marks.',
        'Persisted authoritative started_at and expires_at timestamps in SQLite exam_attempts and computed obtained_marks strictly server-side.',
        'Fixed & Retested',
        'Refreshing the exam page resumes the exact server countdown; submitting past expires_at is flagged and blocked.',
      ],
      [
        'Cross-Site Scripting (XSS) in Exam Content',
        'XSS (OWASP A03)',
        'High',
        'Injected script tags in exam instructions, questions, or student names could hijack active sessions.',
        'Relied exclusively on React automatic output escaping with zero dangerouslySetInnerHTML usage plus Zod input validation.',
        'Fixed & Retested',
        'Submitted <script>alert(1)</script> test strings render strictly as escaped plain text across student and admin views.',
      ],
      [
        'Sensitive Record Exposure at Rest',
        'Cryptographic Failures (OWASP A02)',
        'Medium',
        'Plaintext student roll identifiers and exam submission receipts could be exposed if the database file is leaked.',
        'Encrypted sensitive fields using AES-256-GCM authenticated encryption with random 12-byte IVs and 16-byte authentication tags.',
        'Fixed & Retested',
        'Raw SQLite rows store JSON-encoded ciphertext, IV, and authTag; decryption requires the server key.',
      ],
      [
        'Credential Brute Force on Login Endpoint',
        'Identification & Auth (OWASP A07)',
        'Medium',
        'Automated scripts could rapidly test weak passwords against student or administrator accounts.',
        'Added sliding-window rate limiting on login/register/bootstrap routes, bcrypt cost-10 hashing, and failed-login audit logging.',
        'Fixed & Retested',
        'Repeated rapid auth attempts trigger HTTP 429 Too Many Requests and record warning entries in security_logs.',
      ],
    ];

    for (const item of items) {
      insertVuln.run(item[0], item[1], item[2], item[3], item[4], item[5], item[6]);
    }
  }
}

export function getDbPath() {
  return DB_PATH;
}
