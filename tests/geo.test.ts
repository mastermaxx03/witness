import { expect, it } from "vitest";
import { geo, nextSteps } from "@/lib/visibility/geo";
import type { RunConfig, TrialAnswer } from "@/lib/visibility/types";
const config: RunConfig = {
  brand: { name: "Supabase", domain: "supabase.com", aliases: ["Supa"] },
  competitors: [{ name: "Firebase", domain: "firebase.google.com" }],
  prompts: [{ id: "q", question: "Which backend?" }],
  engines: [{ provider: "gemini", model: "test", temperature: 0 }],
};
function answer(answer: string, extra: Partial<TrialAnswer> = {}): TrialAnswer {
  return {
    ...config.engines[0],
    id: "a",
    promptId: "q",
    prompt: config.prompts[0].question,
    createdAt: new Date(),
    cacheHit: false,
    trial: 1,
    attempts: 1,
    answer,
    ...extra,
  };
}
it.each([
  ["Firebase https://supabase.com", 0],
  ["Supabase", 55],
  ["1. Supabase", 85],
  ["2. Supabase", 75],
  ["3. Supabase", 75],
  ["4. Supabase", 65],
  ["5. Supabase", 65],
  ["6. Supabase", 55],
  ["### 1. [Supabase](https://docs.supabase.com/x)", 100],
  ["Supabase https://supabase.com.fake.org", 55],
  ["Supabase https://other.com/supabase.com", 55],
  ["Supabase https://supabase.com@other.org", 55],
  ["Supabase supabase.com", 70],
] as const)("scores %s", (text, value) =>
  expect(geo(config, [answer(text)]).value).toBe(value),
);
it("uses only successful unbranded AI answers and keeps misses", () => {
  const failed = {
    ...config.engines[0],
    promptId: "q",
    prompt: "Which?",
    trial: 1 as const,
    attempts: 2,
    error: "timeout",
  };
  const excluded = [
    failed,
    answer("Supabase", { provider: "serper" }),
    ...[
      "Supa?",
      "Supabase plans",
      "Firebase?",
      "https://docs.supabase.com",
    ].map((prompt) => answer("Supabase", { prompt })),
  ];
  expect(geo(config, excluded).value).toBeNull();
  expect(
    geo(config, [...excluded, answer("Supabase"), answer("Other")]).value,
  ).toBe(27.5);
});
it("requires actual search evidence and links the precise result", () => {
  const missed = answer("Firebase");
  expect(nextSteps(config, [missed])).toEqual([]);
  const search = answer("4. Supabase comparison https://example.org/compare", {
    provider: "serper",
  });
  const steps = nextSteps(config, [missed, search]);
  expect(steps).toHaveLength(2);
  expect(steps[0].evidence[0].question).toBe(missed.prompt);
  expect(steps[0].evidence[0].detail).toContain("Firebase");
  expect(steps[1].evidence[0].href).toBe("https://example.org/compare");
  expect(
    nextSteps(config, [
      missed,
      search,
      answer("1. Docs https://supabase.com", { provider: "serper" }),
    ]),
  ).toEqual([]);
});
it("separates partial visibility and inconsistent trials from engine disagreements", () => {
  const repeat = { ...config, trialsPerQuestion: 2 as const };
  const first = answer("1. Supabase https://supabase.com");
  expect(
    nextSteps(repeat, [first, answer("Other", { provider: "groq" })]),
  ).toEqual([]);
  expect(
    nextSteps(repeat, [first, answer("Other", { trial: 2 })])[0].evidence,
  ).toHaveLength(2);
  expect(
    nextSteps(config, [
      answer("2. Supabase https://supabase.com"),
      answer("1. Supabase"),
    ])[0].evidence,
  ).toHaveLength(2);
});

import { exportReport } from "@/app/audit/[id]/results/exports";
it("exports the same evidence, GEO score and next steps in both formats", () => {
  const rows = [
    answer("Firebase"),
    answer("4. Supabase comparison https://example.org/compare", {
      provider: "serper",
    }),
    answer("1. Supabase https://supabase.com", { trial: 2 }),
  ];
  const date = "2026-12-18";
  const json = JSON.parse(exportReport("json", config, rows, date));
  expect(json.geo.value).toBe(50);
  expect(json.rows).toHaveLength(3);
  expect(json.nextSteps).toHaveLength(2);
  const md = exportReport("md", config, rows, date);
  for (const str of [
    "50 / 100",
    "Which backend?",
    "Firebase",
    "https://example.org/compare",
    json.nextSteps[0].action,
    date,
  ])
    expect(md).toContain(str);
});
