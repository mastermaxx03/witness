import { it, expect } from "vitest";
import { cell, organic, disputed } from "@/lib/visibility/dossier";
import type { TrialAnswer } from "@/lib/visibility/types";
const brand = { name: "Supabase", domain: "supabase.com" };
const row: TrialAnswer = {
  promptId: "a",
  provider: "serper",
  model: "google",
  prompt: "what?",
  temperature: 0,
  trial: 1,
  answer: "",
  createdAt: new Date(),
  id: "a",
  attempts: 1,
  cacheHit: false,
};
it("counts owned and third-party coverage once per search, independently", () => {
  const result = organic(
    [
      {
        ...row,
        answer: [
          "1. Docs https://docs.supabase.com/page",
          "2. Guide https://other.com/supabase",
          "3. Supabase tools https://notsupabase.com/",
          "5. Supabase vs Firebase https://example.org",
          "11. Supabase https://supabase.com/",
        ].join("\n"),
      },
      {
        ...row,
        trial: 2,
        answer: "1. Other https://supabase.com.example.org/",
      },
    ],
    brand,
  );
  expect(result).toMatchObject({
    total: 2,
    owned: 1,
    third: 1,
    titles: 1,
    average: 3,
  });
  expect(result.matches).toHaveLength(3);
});
it("requires two successful engines to dispute a mention", () => {
  const yes = cell([{ ...row, answer: "1. Supabase" }], brand);
  const no = cell([{ ...row, answer: "1. Firebase" }], brand);
  const failure = cell(
    [
      {
        prompt: "?",
        promptId: "b",
        trial: 1,
        provider: "gemini",
        temperature: 0,
        model: "test",
        attempts: 3,
        error: "timeout",
      },
    ],
    brand,
  );
  expect(disputed([yes, no])).toBe(true);
  expect(disputed([yes, failure])).toBe(false);
  expect(disputed([yes, yes])).toBe(false);
  expect(disputed([no, failure])).toBe(false);
});
