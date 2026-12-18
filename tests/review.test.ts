import { it, expect } from "vitest";
import { engineOptions } from "@/lib/visibility/review/engines";
import { scope, issue } from "@/lib/visibility/review/rules";
import { dedupeCompetitors } from "@/lib/visibility/discovery/competitors";
import { generateQuestions } from "@/lib/visibility/discovery";
import type { ReviewDraft } from "@/lib/visibility/types";

const options = engineOptions({
  NODE_ENV: "test",
  GEMINI_API_KEY: "test",
  SERPER_API_KEY: "test",
});
const draft: ReviewDraft = {
  name: "Linear",
  domain: "linear.app",
  category: "Project management",
  useCases: ["Issue tracking"],
  generatedUses: ["Roadmaps"],
  manual: true,
  competitors: [],
  isDirectory: false,
  questionCount: 5,
  trialsPerQuestion: 1,
  providers: ["gemini"],
  prompts: [{ id: "1", question: "Which tools track bugs?" }],
  warnings: [],
};
it("only enables configured providers", () => {
  expect(options.map((o) => o.available)).toEqual([
    true,
    true,
    false,
    false,
    false,
    false,
  ]);
  const withBrightData = engineOptions({
    NODE_ENV: "test",
    GEMINI_API_KEY: "test",
    SERPER_API_KEY: "test",
    BRIGHTDATA_API_KEY: "bd-key",
  });
  expect(
    withBrightData.map((o) => [o.provider, o.available]),
  ).toEqual([
    ["gemini", true],
    ["serper", true],
    ["openai", false],
    ["chatgpt", true],
    ["ai-overviews", true],
    ["perplexity", false],
  ]);
  const withPerplexity = engineOptions({
    NODE_ENV: "test",
    BRIGHTDATA_API_KEY: "bd-key",
    BRIGHTDATA_DATASET_PERPLEXITY: "gd_perp",
  });
  expect(
    withPerplexity.find((o) => o.provider === "perplexity")?.available,
  ).toBe(true);
  expect(issue(draft, options)).toBeUndefined();
  for (const providers of [[], ["openai"], ["gemini", "gemini"]])
    expect(issue({ ...draft, providers }, options)).toBeTruthy();
});
it("calculates query count and duration from the edited list", () => {
  expect(scope(10, 2, 2)).toEqual({ total: 40, duration: "45 sec" });
  expect(scope(20, 3, 3)).toEqual({ total: 180, duration: "3 min 23 sec" });
});
it("rejects duplicates and oversized lists", () => {
  expect(
    issue(
      {
        ...draft,
        prompts: [
          ...draft.prompts,
          { id: "2", question: "which tools track bugs" },
        ],
      },
      options,
    ),
  ).toBeTruthy();
  expect(
    issue(
      {
        ...draft,
        prompts: Array.from({ length: 21 }, (_, i) => ({
          id: String(i),
          question: "Question " + i,
        })),
      },
      options,
    ),
  ).toBeTruthy();
});
it("applies brand filtering and deduplication during regeneration", async () => {
  const result = await generateQuestions(
    draft,
    [{ name: "Jira", domain: "atlassian.com" }],
    5,
    async () =>
      [
        "Try Linear?",
        "Is Jira good?",
        "See atlassian.com",
        "What tracks bugs?",
        "what tracks bugs",
      ].map((question) => ({ question })),
  );
  expect(result.map((p) => p.question)).toEqual(["What tracks bugs?"]);
});
it("clears duplicate saved competitors so review validation passes", () => {
  const competitors = [
    { name: "Appsmith", domain: "appsmith.com", frequency: 1, selected: true },
    {
      name: "Appsmith",
      domain: "github.com",
      repository: "github.com/appsmithorg/appsmith",
      frequency: 1,
      selected: true,
    },
  ];
  expect(issue({ ...draft, competitors }, options)).toBe(
    "Check for duplicate competitors or the target product.",
  );
  expect(
    issue({ ...draft, competitors: dedupeCompetitors(competitors) }, options),
  ).toBeUndefined();
});
