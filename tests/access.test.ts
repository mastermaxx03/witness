import { afterEach, expect, it, vi } from "vitest";
import { canAudit, validAuditPost } from "@/lib/audit-access";
afterEach(() => {
  vi.unstubAllEnvs();
});
it("allows hosted audits without credentials while requiring a matching HTTPS origin for writes", () => {
  vi.stubEnv("VERCEL", "1");
  const h = new Headers({
    host: "visible.example",
    "content-type": "application/json",
  });
  expect(canAudit()).toBe(true);
  for (const origin of ["https://other.example", "http://visible.example"]) {
    h.set("origin", origin);
    expect(validAuditPost(h)).toBe(false);
  }
  h.set("origin", "https://visible.example");
  expect(validAuditPost(h)).toBe(true);
});
it("keeps local discovery usable", () => {
  vi.stubEnv("VERCEL", "");
  expect(
    validAuditPost(
      new Headers({
        host: "127.0.0.1:3031",
        origin: "http://127.0.0.1:3031",
        "content-type": "application/json",
      }),
    ),
  ).toBe(true);
});
