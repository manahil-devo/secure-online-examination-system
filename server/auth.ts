import type { Request, Response, NextFunction } from 'express';
import { db } from './db.ts';
import { safeEqualHex, sha256Hex } from './crypto.ts';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: 'student' | 'admin';
  encrypted_roll_no: string | null;
  created_at: string;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
  sessionId?: number;
  csrfToken?: string;
}

export function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim().slice(0, 64);
  }
  return (req.socket?.remoteAddress || 'local').slice(0, 64);
}

export function logSecurityEvent(
  userId: number | null,
  eventType: string,
  severity: 'info' | 'warning' | 'critical',
  description: string,
  ipAddress = 'local'
) {
  try {
    db.prepare(`
      INSERT INTO security_logs (user_id, event_type, severity, description, ip_address)
      VALUES (?, ?, ?, ?, ?)
    `).run(userId, eventType, severity, description.slice(0, 500), ipAddress.slice(0, 64));
  } catch (err) {
    console.error('Failed to write security log:', err);
  }
}

export function securityHeaders(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  // Avoid X-Frame-Options: DENY so AI Studio preview iframe loads properly.
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; script-src 'self' 'unsafe-inline' 'unsafe-eval'; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'self';"
  );
  next();
}

const rateBuckets = new Map<string, number[]>();

export function createRateLimiter(maxRequests: number, windowMs: number, bucketName: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = getClientIp(req);
    const key = `${bucketName}:${ip}`;
    const now = Date.now();
    const history = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (history.length >= maxRequests) {
      logSecurityEvent(null, 'RATE_LIMIT_TRIGGERED', 'warning', `Rate limit exceeded on ${bucketName} from ${ip}`, ip);
      res.status(429).json({
        error: 'Too many requests. Please wait a moment before trying again.',
      });
      return;
    }
    history.push(now);
    rateBuckets.set(key, history);
    next();
  };
}

export function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || typeof auth !== 'string') return null;
  if (!auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  return token.length >= 16 ? token : null;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const rawToken = extractBearerToken(req);
  if (!rawToken) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const tokenHash = sha256Hex(rawToken);
  const row = db
    .prepare(
      `SELECT s.id as session_id, s.csrf_token, s.expires_at,
              u.id, u.name, u.email, u.role, u.encrypted_roll_no, u.created_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as
    | (AuthUser & { session_id: number; csrf_token: string; expires_at: string })
    | undefined;

  if (!row) {
    res.status(401).json({ error: 'Session is invalid or has been revoked. Please sign in again.' });
    return;
  }

  if (Date.parse(row.expires_at) <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(row.session_id);
    logSecurityEvent(row.id, 'SESSION_EXPIRED', 'info', `Expired session cleared for ${row.email}`, getClientIp(req));
    res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    return;
  }

  req.user = {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    encrypted_roll_no: row.encrypted_roll_no,
    created_at: row.created_at,
  };
  req.sessionId = row.session_id;
  req.csrfToken = row.csrf_token;
  next();
}

export function requireCsrf(req: AuthedRequest, res: Response, next: NextFunction) {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  const provided = req.headers['x-csrf-token'];
  if (!req.csrfToken || typeof provided !== 'string' || !safeEqualHex(provided, req.csrfToken)) {
    logSecurityEvent(
      req.user?.id ?? null,
      'CSRF_VALIDATION_FAILED',
      'critical',
      `Blocked ${method} ${req.path} due to missing or invalid anti-CSRF token`,
      getClientIp(req)
    );
    res.status(403).json({ error: 'CSRF validation failed. Please refresh your session and retry.' });
    return;
  }
  next();
}

export function requireRole(expectedRole: 'admin' | 'student') {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (req.user.role !== expectedRole) {
      logSecurityEvent(
        req.user.id,
        'UNAUTHORIZED_ACCESS_ATTEMPT',
        'critical',
        `User ${req.user.email} (${req.user.role}) blocked from ${expectedRole}-only route ${req.method} ${req.path}`,
        getClientIp(req)
      );
      res.status(403).json({ error: `Access denied. ${expectedRole === 'admin' ? 'Administrator' : 'Student'} role required.` });
      return;
    }
    next();
  };
}
