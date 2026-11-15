import { describe, it, expect } from "vitest";
import { sanitizePiiFromText, sanitizeSentryEvent } from "./sentry.js";

describe("Sentry PII Sanitizer", () => {
  it("scrubs Indian PAN cards from error strings", () => {
    const raw = "Customer PAN ABCDE1234F failed document verification";
    const cleaned = sanitizePiiFromText(raw);
    expect(cleaned).toBe("Customer PAN [REDACTED_PAN] failed document verification");
    expect(cleaned).not.toContain("ABCDE1234F");
  });

  it("scrubs Bank Account numbers from strings", () => {
    const raw = "Transferred INR 50,000 to account 12345678901234 successfully";
    const cleaned = sanitizePiiFromText(raw);
    expect(cleaned).toBe("Transferred INR 50,000 to account [REDACTED_ACCOUNT] successfully");
    expect(cleaned).not.toContain("12345678901234");
  });

  it("scrubs Indian phone numbers from strings", () => {
    const raw = "OTP delivered to +91 9876543210 via SMS gateway";
    const cleaned = sanitizePiiFromText(raw);
    expect(cleaned).toBe("OTP delivered to [REDACTED_PHONE] via SMS gateway");
    expect(cleaned).not.toContain("9876543210");
  });

  it("scrubs email addresses from strings", () => {
    const raw = "Statement sent to gowtham.raj@example.com";
    const cleaned = sanitizePiiFromText(raw);
    expect(cleaned).toBe("Statement sent to [REDACTED_EMAIL]");
    expect(cleaned).not.toContain("gowtham.raj@example.com");
  });

  it("sanitizes Sentry event exceptions and breadcrumbs deeply", () => {
    const mockEvent = {
      user: { id: "u-001", name: "Gowtham", email: "gowtham@example.com" },
      exception: {
        values: [
          { value: "Database failed for PAN FGHIJ5678K with acct 987654321098" },
        ],
      },
      breadcrumbs: [
        { message: "User phone 9876543210 entered OTP" },
      ],
    };

    const sanitized = sanitizeSentryEvent(mockEvent);

    expect(sanitized.user.id).toBe("anonymous");
    expect(sanitized.user).not.toHaveProperty("name");
    expect(sanitized.exception.values[0]?.value).toContain("[REDACTED_PAN]");
    expect(sanitized.exception.values[0]?.value).toContain("[REDACTED_ACCOUNT]");
    expect(sanitized.breadcrumbs[0]?.message).toContain("[REDACTED_PHONE]");
  });
});

