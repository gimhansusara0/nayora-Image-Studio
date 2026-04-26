/**
 * Callback URL signing.
 *
 * kie's callback hits a public URL — anyone could spoof it.
 * We build URLs with a shared HMAC of (rowId + secret) so we can verify.
 */

import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

function getSecret(): string {
  const s = process.env.CALLBACK_SECRET;
  if (!s || s.length < 32) {
    throw new Error(
      "CALLBACK_SECRET missing or too short (need ≥32 chars). Generate with `openssl rand -hex 32`.",
    );
  }
  return s;
}

function getAppUrl(): string {
  const url = process.env.NEXT_PUBLIC_APP_URL;
  if (!url) throw new Error("NEXT_PUBLIC_APP_URL is not set");
  return url.replace(/\/$/, "");
}

function sign(rowId: string): string {
  return createHmac("sha256", getSecret()).update(rowId).digest("hex");
}

export function buildCallbackUrl(rowId: string): string {
  const sig = sign(rowId);
  return `${getAppUrl()}/api/kie-callback?row=${encodeURIComponent(rowId)}&sig=${sig}`;
}

export function verifyCallbackSignature(rowId: string, sig: string): boolean {
  const expected = sign(rowId);
  if (expected.length !== sig.length) return false;
  try {
    return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(sig, "hex"));
  } catch {
    return false;
  }
}
