import "server-only";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { getServerSupabaseEnv } from "@/lib/env.server";

export const GUEST_CART_COOKIE_NAME = "thrisus_guest_cart";
export const PREVIEW_CART_COOKIE_NAME = "thrisus_preview_cart";

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(input)) {
    return null;
  }
  const padded = input + "=".repeat((4 - (input.length % 4)) % 4);
  const base64 = padded.replace(/-/g, "+").replace(/_/g, "/");
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i]! ^ b[i]!;
  }
  return diff === 0;
}

function getSigningSecret(): string {
  const dedicated = process.env.CART_SIGNING_SECRET?.trim();
  if (dedicated && dedicated.length >= 16) {
    return dedicated;
  }
  if (hasPublicSupabaseEnv()) {
    return getServerSupabaseEnv().supabaseServiceRoleKey;
  }
  return "thrisus-preview-ephemeral-cart-signing-key";
}

async function hmacSignBytes(payloadB64: string, secret: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, textEncoder.encode(payloadB64));
  return new Uint8Array(sig);
}

export async function signHmacToken(payload: string): Promise<string> {
  const payloadB64 = toBase64Url(textEncoder.encode(payload));
  const sigBytes = await hmacSignBytes(payloadB64, getSigningSecret());
  return `${payloadB64}.${toBase64Url(sigBytes)}`;
}

export async function verifyHmacToken(signedToken: string | undefined | null): Promise<string | null> {
  if (!signedToken || typeof signedToken !== "string") {
    return null;
  }
  const parts = signedToken.split(".");
  if (parts.length !== 2) {
    return null;
  }
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) {
    return null;
  }
  const providedSig = fromBase64Url(sigB64);
  const payloadBytes = fromBase64Url(payloadB64);
  if (!providedSig || !payloadBytes) {
    return null;
  }

  const expectedSig = await hmacSignBytes(payloadB64, getSigningSecret());
  if (!timingSafeEqualBytes(providedSig, expectedSig)) {
    return null;
  }

  return textDecoder.decode(payloadBytes);
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", textEncoder.encode(value));
  const bytes = new Uint8Array(digest);
  let hex = "";
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i]!.toString(16).padStart(2, "0");
  }
  return hex;
}
