import { test, expect } from "@playwright/test";

test.describe("Progressive Web App & Manifest", () => {
  test("serves valid web manifest with navy theme color", async ({ request }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.ok()).toBe(true);

    const manifest = (await res.json()) as {
      name: string;
      short_name: string;
      theme_color: string;
      background_color: string;
    };

    expect(manifest.name).toBe("Prasanna Banking Dashboard");
    expect(manifest.short_name).toBe("Prasanna");
    expect(manifest.theme_color).toBe("#0A2540");
    expect(manifest.background_color).toBe("#051322");
  });
});

