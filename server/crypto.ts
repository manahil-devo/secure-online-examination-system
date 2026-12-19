import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

const BCRYPT_ROUNDS = 10;

// AES-256-GCM key is loaded from environment variable AES_ENCRYPTION_KEY (64 hex chars = 32 bytes).
// When unset in preview, a runtime CSPRNG key is derived in memory — never hardcoded.
const rawEnvKey = (process.env.AES_ENCRYPTION_KEY || '').trim();
let activeKey: Buffer;
let keySource: 'environment' | 'ephemeral-memory';

if (/^[a-fA-F0-9]{64}$/.test(rawEnvKey)) {
  activeKey = Buffer.from(rawEnvKey, 'hex');
  keySource = 'environment';
} else {
  activeKey = crypto.randomBytes(32);
  keySource = 'ephemeral-memory';
}

export function getEncryptionMeta() {
  return {
    algorithm: 'AES-256-GCM',
    keyLengthBits: 256,
    ivLengthBytes: 12,
    authTagLengthBytes: 16,
    keySource,
    keyFingerprint: crypto.createHash('sha256').update(activeKey).digest('hex').slice(0, 12),
  };
}

export interface EncryptedPayload {
  ciphertext: string; // base64
  iv: string; // base64
  authTag: string; // base64
  alg: 'AES-256-GCM';
}

export function encryptField(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', activeKey, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const payload: EncryptedPayload = {
    ciphertext: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    alg: 'AES-256-GCM',
  };
  return JSON.stringify(payload);
}

export function decryptField(serializedPayload: string): string {
  const parsed = JSON.parse(serializedPayload) as EncryptedPayload;
  if (!parsed || parsed.alg !== 'AES-256-GCM' || !parsed.iv || !parsed.authTag || !parsed.ciphertext) {
    throw new Error('Invalid encrypted payload format.');
  }
  const iv = Buffer.from(parsed.iv, 'base64');
  const authTag = Buffer.from(parsed.authTag, 'base64');
  const ciphertext = Buffer.from(parsed.ciphertext, 'base64');

  const decipher = crypto.createDecipheriv('aes-256-gcm', activeKey, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
