import * as Sentry from "@sentry/react";

/**
 * Strips PII (PAN, Account numbers, Indian phone numbers, emails) from text strings.
 */
export function sanitizePiiFromText(text: string): string {
  if (!text || typeof text !== "string") return text;

  // 1. PAN numbers: 5 letters, 4 digits, 1 letter (e.g. ABCDE1234F)
  let result = text.replace(/[A-Z]{5}[0-9]{4}[A-Z]/gi, "[REDACTED_PAN]");

  // 2. Email addresses
  result = result.replace(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    "[REDACTED_EMAIL]"
  );

  // 3. Indian Phone numbers with +91 country code
  result = result.replace(/(?:\+91[\-\s]?)[6-9]\d{9}\b/g, "[REDACTED_PHONE]");

  // 4. Phone numbers preceded by phone/mobile
  result = result.replace(/(?:phone|mobile)[\s:]+[6-9]\d{9}\b/gi, "phone [REDACTED_PHONE]");

  // 5. Bank Account numbers (11 to 18 digits, or 9-10 digits when preceded by account/acct)
  result = result.replace(/(?:acct|account)[\s:]+\d{9,18}\b/gi, "account [REDACTED_ACCOUNT]");
  result = result.replace(/\b\d{11,18}\b/g, "[REDACTED_ACCOUNT]");

  // 6. Remaining 10-digit mobile numbers starting with 6-9
  result = result.replace(/\b[6-9]\d{9}\b/g, "[REDACTED_PHONE]");

  // 7. Any remaining 9-18 digit numeric sequences
  result = result.replace(/\b\d{9,18}\b/g, "[REDACTED_ACCOUNT]");

  return result;
}

/**
 * Deep sanitization of Sentry error events to prevent PII transmission.
 */
export function sanitizeSentryEvent<T extends Record<string, unknown>>(event: T): T {
  const sanitized = JSON.parse(JSON.stringify(event)) as Record<string, unknown>;

  // Strip user personal info if present
  if (sanitized["user"] && typeof sanitized["user"] === "object") {
    sanitized["user"] = { id: "anonymous" };
  }

  // Sanitize exception messages
  const exception = sanitized["exception"] as
    | { values?: Array<{ value?: string }> }
    | undefined;
  if (exception?.values && Array.isArray(exception.values)) {
    for (const val of exception.values) {
      if (val.value) {
        val.value = sanitizePiiFromText(val.value);
      }
    }
  }

  // Sanitize breadcrumbs
  const breadcrumbs = sanitized["breadcrumbs"] as
    | Array<{ message?: string; data?: Record<string, unknown> }>
    | undefined;
  if (breadcrumbs && Array.isArray(breadcrumbs)) {
    for (const b of breadcrumbs) {
      if (b.message) {
        b.message = sanitizePiiFromText(b.message);
      }
      if (b.data) {
        b.data = JSON.parse(sanitizePiiFromText(JSON.stringify(b.data))) as Record<
          string,
          unknown
        >;
      }
    }
  }

  return sanitized as T;
}

/**
 * Initialize Sentry if VITE_SENTRY_DSN is configured.
 */
export function initSentry(): void {
  const dsn = (import.meta.env["VITE_SENTRY_DSN"] as string | undefined)?.trim();
  if (!dsn) {
    return;
  }

  try {
    Sentry.init({
      dsn,
      integrations: [],
      beforeSend(event) {
        return sanitizeSentryEvent(event as unknown as Record<string, unknown>) as unknown as Sentry.ErrorEvent;
      },
    });
  } catch (err) {
    console.warn("Sentry initialization skipped:", err);
  }
}
