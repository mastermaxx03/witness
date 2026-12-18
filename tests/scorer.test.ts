import { expect, it } from "vitest";
import { score } from "@/lib/visibility/scorer";
import { matcher, visibleText } from "@/lib/visibility/scorer/mentions";
import { rank } from "@/lib/visibility/scorer/rank";
import { run } from "@/lib/visibility/runner";
import { memoryCache } from "@/lib/visibility/cache/memory";
import type { RunConfig } from "@/lib/visibility/types";

const brand = { name: "Supabase", domain: "supabase.com" };
const pattern = matcher(brand);
const config: RunConfig = {
  brand,
  competitors: [{ name: "Neon", domain: "neon.tech" }],
  prompts: [{ id: "q", question: "What is best?" }],
  engines: ["a", "b"].map((model) => ({
    provider: "test",
    model,
    temperature: 0,
  })),
};

it.each([
  "mySupabase",
  "SupabaseAlternative",
  "https://example.com/Supabase",
  "user@supabase.com",
  "supabase.com/docs",
  "supabase_2",
  "[docs](https://supabase.com)",
])("ignores %s", (text) => {
  expect(pattern.test(visibleText(text))).toBe(false);
});
it.each([
  "SUPABASE!",
  "Supabase's",
  "**Supabase**",
  "[Supabase](https://supabase.com)",
])("matches %s", (text) => {
  expect(pattern.test(visibleText(text))).toBe(true);
});
it("supports punctuation and aliases", () => {
  const match = matcher({ ...brand, name: "C++", aliases: ["C Plus Plus"] });
  expect(match.test("Use C++ today")).toBe(true);
  expect(match.test("C Plus Plus")).toBe(true);
  expect(match.test("C")).toBe(false);
});
it.each([
  ["Supabase is good", null],
  ["- Neon\n- Supabase", 2],
  ["1) Neon\n2) **Supabase**", 2],
  ["1. Neon — similar to Supabase\n2. Supabase", 2],
  ["Supabase\n3. Supabase\n4. Supabase", 3],
] as const)("ranks %s", (text, expected) =>
  expect(rank(visibleText(text), pattern)).toBe(expected),
);

it("aggregates successful answers and measures variance only within an engine", async () => {
  const results = await run(
    { ...config, trialsPerQuestion: 2 },
    {
      cache: memoryCache(),
      providers: {
        test: async (k) =>
          k.model === "b"
            ? "Neon"
            : k.trial === 1
              ? "1. Neon\n2. Supabase — Supabase"
              : "Other",
      },
    },
  );
  const { overall, perEngine } = score(config, results);
  expect(overall.target).toMatchObject({
    mentions: 1,
    mentionRate: 25,
    share: 25,
    averageRank: 2,
  });
  expect(overall.competitors[0].share).toBe(75);
  expect(overall.variance).toBe(0.125);
  expect(overall.inconsistentRate).toBe(50);
  expect(perEngine.map((m) => m.variance)).toEqual([0.25, 0]);
  expect(perEngine.map((m) => m.target.mentionRate)).toEqual([50, 0]);
});

it("does not count failures as misses or compare different engines as repeats", async () => {
  const rows = await run(config, {
    cache: memoryCache(),
    providers: { test: async (k) => (k.model === "a" ? "Supabase" : "") },
  });
  const card = score(config, rows);
  expect(card.overall).toMatchObject({
    failed: 1,
    successful: 1,
    variance: null,
    target: { mentionRate: 100, averageRank: null },
  });
  expect(card.perEngine[1].target).toMatchObject({
    mentionRate: null,
    share: null,
  });
});
