import crypto from "node:crypto";

export const SESSION_COOKIE_NAME = "prasanna_session";
export const SESSION_MAX_AGE_SEC = 30 * 60; // 30 minutes in seconds

export function getSessionSecret(): string {
  return (
    process.env["SESSION_SECRET"] ||
    "prasanna-default-in-memory-session-secret-key-32chars"
  );
}

/**
 * Sign a session token for a given userId with a 30-minute sliding expiry.
 * Token format: `${userId}.${expiresAt}.${signature}`
 */
export function signSession(
  userId: string,
  secret: string = getSessionSecret(),
  maxAgeMs: number = SESSION_MAX_AGE_SEC * 1000
): string {
  const expiresAt = Date.now() + maxAgeMs;
  const payload = `${userId}.${expiresAt}`;
  const signature = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

/**
 * Verify a session token. Rejects expired or tampered signatures using timingSafeEqual.
 */
export function verifySession(
  token: string | null | undefined,
  secret: string = getSessionSecret()
): { userId: string } | null {
  if (!token || typeof token !== "string") return null;

  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [userId, expiresAtStr, signature] = parts;
  if (!userId || !expiresAtStr || !signature) return null;

  const expiresAt = parseInt(expiresAtStr, 10);
  if (isNaN(expiresAt) || Date.now() > expiresAt) {
    return null; // Expired
  }

  const payload = `${userId}.${expiresAtStr}`;
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");

  if (signature.length !== expectedSignature.length) return null;

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSignature);

  try {
    if (!crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null; // Tampered signature
    }
  } catch (_e) {
    return null;
  }

  return { userId };
}

/**
 * Extract the session cookie from a standard Cookie header string.
 */
export function parseSessionCookie(cookieHeader: string | null | undefined): string | null {
  if (!cookieHeader) return null;
  const match = cookieHeader.match(
    new RegExp(`(?:^|;\\s*)${SESSION_COOKIE_NAME}=([^;]+)`)
  );
  return match && match[1] ? decodeURIComponent(match[1]) : null;
}

/**
 * Serialize a Set-Cookie header with httpOnly, SameSite=Lax, Secure, and 30-min Max-Age.
 */
export function serializeSessionCookie(
  userId: string,
  isSecure: boolean = process.env["NODE_ENV"] === "production",
  secret: string = getSessionSecret()
): string {
  const token = signSession(userId, secret);
  const secureFlag = isSecure ? "; Secure" : "";
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${SESSION_MAX_AGE_SEC}; HttpOnly; SameSite=Lax${secureFlag}`;
}

/**
 * Clear the session cookie.
 */
export function serializeClearCookie(
  isSecure: boolean = process.env["NODE_ENV"] === "production"
): string {
  const secureFlag = isSecure ? "; Secure" : "";
  return `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secureFlag}`;
}
