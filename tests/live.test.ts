import { it, expect } from "vitest";
import {
  liveDependencies,
  publicAddress,
  ServiceError,
} from "@/lib/visibility/discovery/live";
import { discover } from "@/lib/visibility/discovery";

it.each([
  "10.0.0.1",
  "127.0.0.1",
  "169.254.169.254",
  "::1",
  "::ffff:192.168.0.1",
  "fd00::1",
])("blocks %s", (ip) => expect(publicAddress(ip)).toBe(false));
it("allows public addresses", () =>
  expect(publicAddress("1.1.1.1")).toBe(true));

it.skipIf(!process.env.WITNESS_TEST_SITE)(
  "checks live discovery on demand",
  async () => {
    const deps = liveDependencies();
    const search = deps.search;
    deps.search = async (q) => {
      try {
        return await search(q);
      } catch (e) {
        console.log(e instanceof ServiceError ? e.message : "Search failed");
        throw e;
      }
    };
    const result = await discover(
      { url: process.env.WITNESS_TEST_SITE!, questionCount: 5 },
      deps,
      console.log,
    );
    console.log(
      result.name,
      result.category,
      result.competitors.map((c) => [c.name, c.repository ?? c.domain, c.frequency, c.selected, c.directEvidence]),
      result.prompts.map((p) => p.question),
      result.warnings.length,
    );
    expect(result.prompts).toHaveLength(5);
    expect(result.competitors.length).toBeGreaterThan(0);
  },
  120000,
);
