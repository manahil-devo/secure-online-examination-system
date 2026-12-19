import { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Lock, RefreshCw, ShieldAlert } from 'lucide-react';
import { ApiError, apiRequest } from '../lib/api';
import type { EncryptionMeta, SelfCheckResponse } from '../types';

interface SecurityLabPanelProps {
  initialMeta: EncryptionMeta | null;
}

export function SecurityLabPanel({ initialMeta }: SecurityLabPanelProps) {
  const [plaintext, setPlaintext] = useState('CS-2026-1042 | Midterm Exam Receipt | Verified');
  const [serializedPayload, setSerializedPayload] = useState('');
  const [decryptedOutput, setDecryptedOutput] = useState<string | null>(null);
  const [cryptoError, setCryptoError] = useState<string | null>(null);
  const [cryptoMeta, setCryptoMeta] = useState<EncryptionMeta | null>(initialMeta);
  const [busy, setBusy] = useState(false);

  const [selfCheck, setSelfCheck] = useState<SelfCheckResponse | null>(null);
  const [checking, setChecking] = useState(false);

  async function runSelfCheck() {
    setChecking(true);
    try {
      const res = await apiRequest<SelfCheckResponse>('/api/admin/self-check');
      setSelfCheck(res);
    } catch {
      // handled silently in table state
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    void runSelfCheck();
  }, []);

  async function handleEncrypt() {
    setBusy(true);
    setCryptoError(null);
    setDecryptedOutput(null);
    try {
      const res = await apiRequest<{
        serialized: string;
        meta: EncryptionMeta;
      }>('/api/admin/crypto-demo', {
        method: 'POST',
        body: JSON.stringify({ mode: 'encrypt', text: plaintext }),
      });
      setSerializedPayload(res.serialized);
      setCryptoMeta(res.meta);
    } catch (err) {
      setCryptoError(err instanceof ApiError ? err.message : 'Encryption failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDecrypt() {
    setBusy(true);
    setCryptoError(null);
    setDecryptedOutput(null);
    try {
      const res = await apiRequest<{ plaintext: string; verified: boolean }>(
        '/api/admin/crypto-demo',
        {
          method: 'POST',
          body: JSON.stringify({ mode: 'decrypt', serialized: serializedPayload }),
        }
      );
      setDecryptedOutput(res.plaintext);
    } catch (err) {
      setCryptoError(err instanceof ApiError ? err.message : 'Decryption failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Live AES-256-GCM Lab */}
      <section className="rounded-lg border border-[#E2E8F0] bg-white p-6">
        <div className="flex flex-col justify-between gap-2 border-b border-[#E2E8F0] pb-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#0F172A]">
              AES-256-GCM Encryption Demonstration
            </h2>
            <p className="mt-1 text-sm text-[#475569]">
              Encrypt sensitive examination text with the server key, then try modifying one
              character of the JSON payload before decrypting to observe authentication tag
              tamper detection.
            </p>
          </div>
          {cryptoMeta && (
            <p className="font-mono text-xs text-[#64748B] whitespace-nowrap">
              {cryptoMeta.algorithm} · Key ID {cryptoMeta.keyFingerprint}
            </p>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <label
              htmlFor="crypto-plain"
              className="block text-xs font-medium text-[#475569]"
            >
              Plaintext Sample (e.g. student roll number or receipt)
            </label>
            <textarea
              id="crypto-plain"
              rows={3}
              value={plaintext}
              onChange={(e) => setPlaintext(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F2942] focus:outline-none focus:ring-2 focus:ring-[#0F2942]/15"
            />
            <button
              type="button"
              disabled={busy || !plaintext.trim()}
              onClick={() => void handleEncrypt()}
              className="mt-3 inline-flex items-center gap-2 rounded-md bg-[#0F2942] px-4 py-2 text-xs font-medium text-white hover:bg-[#163A5C] disabled:opacity-60"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Encrypt with AES-256-GCM
            </button>

            <div className="mt-5 text-xs leading-relaxed text-[#64748B]">
              <p className="font-medium text-[#0F172A]">Encrypted Fields in ExamVault</p>
              <p className="mt-1">
                Student roll/registration IDs (<span className="font-mono">users.encrypted_roll_no</span>)
                and finalized exam score receipts (<span className="font-mono">results.encrypted_receipt</span>)
                are encrypted at rest with random 12-byte IVs and verified on read using a 16-byte GCM authentication tag.
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="crypto-cipher"
              className="block text-xs font-medium text-[#475569]"
            >
              Encrypted Envelope (Ciphertext · IV · Auth Tag)
            </label>
            <textarea
              id="crypto-cipher"
              rows={5}
              value={serializedPayload}
              onChange={(e) => setSerializedPayload(e.target.value)}
              placeholder='Click "Encrypt with AES-256-GCM" to generate a real ciphertext JSON envelope.'
              className="mt-1.5 w-full rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#0F2942] focus:outline-none focus:ring-2 focus:ring-[#0F2942]/15"
            />
            <button
              type="button"
              disabled={busy || !serializedPayload.trim()}
              onClick={() => void handleDecrypt()}
              className="mt-3 inline-flex items-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#0F2942] hover:bg-[#F1F5F9] disabled:opacity-50"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              Decrypt & Verify Auth Tag
            </button>

            {decryptedOutput !== null && (
              <div className="mt-4 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-xs text-[#065F46]">
                <p className="inline-flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Integrity Verified — Decrypted Plaintext:
                </p>
                <p className="mt-1 font-mono text-[#0F172A]">{decryptedOutput}</p>
              </div>
            )}

            {cryptoError && (
              <div
                role="alert"
                className="mt-4 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]"
              >
                <p className="inline-flex items-center gap-1.5 font-semibold">
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  Verification Failed
                </p>
                <p className="mt-1">{cryptoError}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Active Safeguard Self-Check */}
      <section className="rounded-lg border border-[#E2E8F0] bg-white p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-[#E2E8F0] pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#0F172A]">
              Live Backend Security Checks
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Inspects active server headers, foreign-key enforcement, session storage, and encryption configuration.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void runSelfCheck()}
            disabled={checking}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#0F2942] hover:bg-[#F1F5F9] whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />
            Re-run Checks
          </button>
        </div>

        <div className="mt-4 divide-y divide-[#E2E8F0]">
          {selfCheck?.checks.map((item) => (
            <div key={item.name} className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-medium text-[#0F172A]">{item.name}</p>
                <p className="text-xs text-[#64748B]">{item.detail}</p>
              </div>
              <span
                className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                  item.passed ? 'text-[#047857]' : 'text-[#B91C1C]'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {item.passed ? 'Active' : 'Needs Review'}
              </span>
            </div>
          )) || (
            <p className="py-6 text-center text-sm text-[#64748B]">Running live backend checks…</p>
          )}
        </div>

        {selfCheck && (
          <div className="mt-5 border-t border-[#E2E8F0] pt-4">
            <h3 className="text-xs font-semibold text-[#0F172A]">Active HTTP Response Headers</h3>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {Object.entries(selfCheck.headersApplied).map(([header, value]) => (
                <div key={header} className="rounded bg-[#F8FAFC] px-3 py-2 text-xs">
                  <span className="font-mono font-medium text-[#0F2942]">{header}</span>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-[#64748B]">{value}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
