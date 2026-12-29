import crypto from "crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

export const SESSION_COOKIE_NAME = "suka_cerita_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 hari

export interface AdminSession {
  email: string;
  iat: number;
  exp: number;
}

interface LoginAttemptRecord {
  count: number;
  windowStart: number;
  lockedUntil: number;
}

declare global {
  var __sukaCeritaLoginAttempts: Map<string, LoginAttemptRecord> | undefined;
}

const loginAttempts =
  globalThis.__sukaCeritaLoginAttempts ?? new Map<string, LoginAttemptRecord>();
globalThis.__sukaCeritaLoginAttempts = loginAttempts;

function getSessionSecret(): string {
  return process.env.SESSION_SECRET?.trim() ?? "";
}

function getAdminEmail(): string {
  return process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? "";
}

function getAdminPasswordHash(): string {
  return process.env.ADMIN_PASSWORD_HASH?.trim() ?? "";
}

function getAdminPasswordFallback(): string {
  return process.env.ADMIN_PASSWORD?.trim() ?? "";
}

export function isAuthConfigured(): boolean {
  const email = getAdminEmail();
  const secret = getSessionSecret();
  const hasPassword =
    getAdminPasswordHash().length > 0 || getAdminPasswordFallback().length > 0;
  return email.length > 0 && secret.length >= 32 && hasPassword;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string): boolean {
  const storedHash = getAdminPasswordHash();
  if (storedHash) {
    const parts = storedHash.split(":");
    if (parts.length !== 2) return false;
    const [salt, expectedHex] = parts;
    if (!salt || !expectedHex || expectedHex.length % 2 !== 0) return false;
    try {
      const expectedBuf = Buffer.from(expectedHex, "hex");
      const actualBuf = crypto.scryptSync(password, salt, expectedBuf.length);
      if (actualBuf.length !== expectedBuf.length) return false;
      return crypto.timingSafeEqual(actualBuf, expectedBuf);
    } catch {
      return false;
    }
  }

  const fallback = getAdminPasswordFallback();
  if (fallback && process.env.NODE_ENV !== "production") {
    const a = crypto.createHash("sha256").update(password).digest();
    const b = crypto.createHash("sha256").update(fallback).digest();
    return crypto.timingSafeEqual(a, b);
  }

  return false;
}

function signPayload(payloadB64: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");
}

export function createSessionToken(email: string): string {
  const secret = getSessionSecret();
  if (secret.length < 32) {
    throw new Error("SESSION_SECRET belum dikonfigurasi dengan benar.");
  }
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub: email.toLowerCase(),
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const signature = signPayload(payloadB64, secret);
  return `${payloadB64}.${signature}`;
}

export function verifySessionToken(
  token: string | undefined | null
): AdminSession | null {
  if (!token) return null;
  const secret = getSessionSecret();
  if (secret.length < 32) return null;

  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0 || dotIdx !== token.lastIndexOf(".")) return null;

  const payloadB64 = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!payloadB64 || !sig) return null;

  const expectedSig = signPayload(payloadB64, secret);
  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const raw = Buffer.from(payloadB64, "base64url").toString("utf8");
    const parsed = JSON.parse(raw) as {
      sub?: unknown;
      iat?: unknown;
      exp?: unknown;
    };
    if (
      typeof parsed.sub !== "string" ||
      typeof parsed.iat !== "number" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }

    const now = Math.floor(Date.now() / 1000);
    if (parsed.exp <= now) return null;

    const configuredEmail = getAdminEmail();
    if (!configuredEmail || parsed.sub.toLowerCase() !== configuredEmail) {
      return null;
    }

    return {
      email: parsed.sub,
      iat: parsed.iat,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

async function shouldUseSecureCookie(): Promise<boolean> {
  const mode = (process.env.COOKIE_SECURE?.trim().toLowerCase() || "auto");
  if (mode === "true") return true;
  if (mode === "false") return false;

  try {
    const hdrs = await headers();
    const forwardedProto = hdrs
      .get("x-forwarded-proto")
      ?.split(",")[0]
      ?.trim()
      .toLowerCase();
    if (forwardedProto === "https") return true;
    if (forwardedProto === "http") return false;

    const origin = hdrs.get("origin") || hdrs.get("referer") || "";
    if (origin.startsWith("https://")) return true;
  } catch {
    // Fallback ke non-secure bila headers() tidak tersedia
  }
  return false;
}

export async function createSession(email: string): Promise<void> {
  const token = createSessionToken(email);
  const secure = await shouldUseSecureCookie();
  const cookieStore = await cookies();

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure,
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function destroySession(): Promise<void> {
  const secure = await shouldUseSecureCookie();
  const cookieStore = await cookies();

  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure,
    maxAge: 0,
  });
}

export async function getSession(): Promise<AdminSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function requireAdmin(): Promise<AdminSession> {
  const session = await getSession();
  if (!session) {
    throw new Error("Akses ditolak. Sesi admin pemilik tidak valid.");
  }
  return session;
}

export async function requireAdminPage(): Promise<AdminSession> {
  const session = await getSession();
  if (!session) {
    redirect("/admin/login");
  }
  return session;
}

async function getClientRateLimitKey(): Promise<string> {
  try {
    const hdrs = await headers();
    const forwarded = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim();
    const realIp = hdrs.get("x-real-ip")?.trim();
    return forwarded || realIp || "local";
  } catch {
    return "local";
  }
}

export async function verifyAdminCredentials(
  emailInput: string,
  passwordInput: string
): Promise<{ ok: boolean; email?: string; error?: string }> {
  if (!isAuthConfigured()) {
    return {
      ok: false,
      error:
        "Autentikasi admin belum dikonfigurasi. Periksa ADMIN_EMAIL, ADMIN_PASSWORD_HASH, dan SESSION_SECRET di .env.local.",
    };
  }

  const key = await getClientRateLimitKey();
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxAttempts = 10;

  let record = loginAttempts.get(key);
  if (record && record.lockedUntil > now) {
    const waitMin = Math.ceil((record.lockedUntil - now) / 60000);
    return {
      ok: false,
      error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${waitMin} menit.`,
    };
  }

  if (!record || now - record.windowStart > windowMs) {
    record = { count: 0, windowStart: now, lockedUntil: 0 };
  }

  const configuredEmail = getAdminEmail();
  const normalizedInput = emailInput.trim().toLowerCase();

  const emailDigestA = crypto
    .createHash("sha256")
    .update(normalizedInput)
    .digest();
  const emailDigestB = crypto
    .createHash("sha256")
    .update(configuredEmail)
    .digest();
  const emailMatch = crypto.timingSafeEqual(emailDigestA, emailDigestB);
  const passwordMatch = verifyPassword(passwordInput);

  if (!emailMatch || !passwordMatch) {
    record.count += 1;
    if (record.count >= maxAttempts) {
      record.lockedUntil = now + windowMs;
    }
    loginAttempts.set(key, record);

    // Jeda konstan ringan untuk meredam brute-force
    await new Promise((resolve) => setTimeout(resolve, 350));

    return {
      ok: false,
      error: "Email atau kata sandi salah.",
    };
  }

  loginAttempts.delete(key);
  return { ok: true, email: configuredEmail };
}
