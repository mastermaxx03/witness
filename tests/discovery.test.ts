import { confirm } from "@/lib/visibility/runner/confirm";
import { run } from "@/lib/visibility/runner";
import { score } from "@/lib/visibility/scorer";
import { memoryCache } from "@/lib/visibility/cache/memory";
import type { Provider } from "@/lib/visibility/types";
import { expect, it, vi } from "vitest";
import { domain } from "@/lib/visibility/discovery/domains";
import {
  competitors,
  dedupeCompetitors,
} from "@/lib/visibility/discovery/competitors";
import { discover } from "@/lib/visibility/discovery";
import type { DiscoveryDependencies } from "@/lib/visibility/types";

const product = {
  name: "Supabase",
  domain: "supabase.com",
  category: "BaaS",
  isDirectory: false,
  useCases: ["Authentication"],
};
const urls = (...values: string[]) => values.map((url) => ({ url }));

it.each([
  ["https://DOCS.Supabase.com/docs", "supabase.com"],
  ["www.example.co.uk/path", "example.co.uk"],
  ["firebase.google.com", "firebase.google.com"],
  ["project.github.io", "project.github.io"],
])("normalizes %s", (url, expected) => expect(domain(url)).toBe(expected));

it.each([
  "localhost",
  "http://127.0.0.1",
  "http://[::1]",
  "http://169.254.169.254",
  "file:///etc/passwd",
  "bad url",
])("rejects %s", (url) => expect(() => domain(url)).toThrow());

it("counts distinct searches and excludes the target, social, wiki and directory sites", () => {
  const results = competitors(
    [
      urls(
        "neon.tech",
        "docs.neon.tech",
        "docs.supabase.com",
        "reddit.com",
        "en.wikipedia.org",
        "g2.com",
        "producthunt.com",
        "notreddit.com",
      ),
      urls("neon.tech"),
    ],
    product,
  );
  expect(results.map((c) => [c.domain, c.frequency])).toEqual([
    ["neon.tech", 2],
    ["notreddit.com", 1],
  ]);
});

it("retains other directories for launchpads", () => {
  const results = competitors(
    [urls("g2.com", "producthunt.com", "reddit.com", "wikipedia.org")],
    { ...product, isDirectory: true, domain: "producthunt.com" },
  );
  expect(results.map((c) => c.domain)).toEqual(["g2.com"]);
});

it("keeps project identities separate, merges verified homepages and skips issue pages and curated lists", () => {
  const results = competitors(
    [
      urls(
        "github.com/team/one",
        "github.com/team/two",
        "github.com/team/awesome-db",
        "github.com/team/one/issues/3",
        "github.com/topics/database",
        "github.com/supabase/supabase",
      ),
      [{ url: "github.com/team/one", homepage: "one.dev" }, { url: "one.dev" }],
    ],
    product,
  );
  expect(results).toMatchObject([
    {
      domain: "one.dev",
      frequency: 2,
      selected: true,
      repository: "github.com/team/one",
    },
    {
      domain: "github.com",
      selected: false,
      repository: "github.com/team/two",
    },
  ]);
});

it("merges official homepages and org repos sharing the same classified product name", () => {
  const results = competitors(
    [
      [
        { url: "https://www.appsmith.com", productName: "Appsmith" },
        {
          url: "https://github.com/appsmithorg/appsmith",
          productName: "Appsmith",
        },
        { url: "https://retool.com", productName: "Retool" },
        { url: "https://tryretool.com", productName: "Retool" },
      ],
    ],
    product,
  );
  expect(results).toEqual([
    {
      name: "Appsmith",
      domain: "appsmith.com",
      repository: "github.com/appsmithorg/appsmith",
      frequency: 1,
      selected: false,
    },
    {
      name: "Retool",
      domain: "retool.com",
      frequency: 1,
      selected: false,
    },
  ]);
});

it("deduplicates legacy saved competitor entries by name and location", () => {
  expect(
    dedupeCompetitors([
      { name: "Appsmith", domain: "appsmith.com", frequency: 1, selected: true },
      {
        name: "Appsmith",
        domain: "github.com",
        repository: "github.com/appsmithorg/appsmith",
        frequency: 1,
        selected: false,
      },
    ]),
  ).toEqual([
    {
      name: "Appsmith",
      domain: "appsmith.com",
      repository: "github.com/appsmithorg/appsmith",
      frequency: 1,
      selected: true,
    },
  ]);
});

export function fixtures(): DiscoveryDependencies {
  return {
    fetch: vi.fn(
      async (url: string) =>
        new Response(
          url.endsWith("/products")
            ? "Managed database"
            : '<a href="/products">Products</a><a href="https://other.com/features">Other</a><script>spam</script>',
        ),
    ),
    search: vi.fn(async () => urls("neon.tech", "g2.com")),
    llm: vi.fn(async (input: string) =>
      input.startsWith("Extract")
        ? product
        : input.startsWith("Classify")
          ? Array.from({ length: 6 }, (_, id) => ({
              id,
              url: input.includes("g2.com") && id % 2 ? "g2.com" : "neon.tech",
              name: input.includes("g2.com") && id % 2 ? "G2" : "Neon",
            }))
          : Array.from({ length: 20 }, (_, i) => ({
              question: `Which tools support workflow ${i}?`,
            })),
    ),
  };
}

it("extracts same-origin content and defaults to ten questions and one trial", async () => {
  const deps = fixtures();
  const draft = await discover({ url: product.domain }, deps);
  expect(deps.fetch).toHaveBeenCalledTimes(2);
  expect(deps.llm).toHaveBeenCalledWith(
    expect.stringContaining("Managed database"),
  );
  expect(deps.llm).not.toHaveBeenCalledWith(expect.stringContaining("spam"));
  expect(draft.prompts).toHaveLength(10);
  expect(draft.trialsPerQuestion).toBe(1);
});

it("keeps partial results and warns about missing questions", async () => {
  const deps = fixtures();
  vi.mocked(deps.search).mockRejectedValueOnce(Error());
  vi.mocked(deps.llm)
    .mockResolvedValueOnce(product)
    .mockResolvedValueOnce([{ id: 0, name: "Neon", url: "neon.tech" }])
    .mockResolvedValueOnce(
      ["Try Supabase?", "Try Neon?", "Which tools?", "which tools"].map(
        (question) => ({ question }),
      ),
    );
  const draft = await discover({ url: product.domain }, deps);
  expect(draft.prompts).toHaveLength(1);
  expect(draft.warnings).toHaveLength(2);
});

it("rejects invalid extraction and empty websites", async () => {
  const deps = fixtures();
  vi.mocked(deps.llm).mockResolvedValueOnce({});
  await expect(discover({ url: product.domain }, deps)).rejects.toThrow(
    "Invalid discovery",
  );
  deps.fetch = async () => new Response("");
  await expect(discover({ url: product.domain }, deps)).rejects.toThrow(
    "Insufficient",
  );
});

it("rejects unsupported presets", async () => {
  await expect(
    discover({ url: product.domain, questionCount: 15 as 10 }, fixtures()),
  ).rejects.toThrow();
});

it.each([5, 10, 20] as const)(
  "runs %i reviewed questions on three engines and caches every trial",
  async (questionCount) => {
    const draft = await discover(
      { url: product.domain, questionCount, trialsPerQuestion: 2 },
      fixtures(),
    );
    draft.prompts[0].question = "Which database should I use?";
    const config = confirm(draft, [
      { provider: "first", model: "a", temperature: 0.7 },
      { provider: "first", model: "b", temperature: 0.7 },
      { provider: "second", model: "a", temperature: 0.7 },
    ]);
    draft.prompts.pop();
    const provider = vi.fn<Provider>(async (key) =>
      key.provider === "second"
        ? "Neon"
        : key.model === "a"
          ? "1. Supabase"
          : "1. Neon\n2. Supabase",
    );
    const options = {
      cache: memoryCache(),
      providers: { first: provider, second: provider },
    };
    const rows = await run(config, options);
    expect(rows).toHaveLength(questionCount * 6);
    expect(rows[0].prompt).toBe("Which database should I use?");
    const card = score(config, rows);
    expect(card.overall.target.mentionRate).toBeCloseTo(200 / 3);
    expect(card.overall.target.averageRank).toBe(1.5);
    expect(card.overall.target.share).toBe(50);
    expect(card.overall.variance).toBe(0);
    expect(card.perEngine.map((engine) => engine.target.mentionRate)).toEqual([
      100, 100, 0,
    ]);
    const repeat = await run(config, options);
    expect(repeat.every((row) => "cacheHit" in row && row.cacheHit)).toBe(true);
    expect(provider).toHaveBeenCalledTimes(questionCount * 6);
    expect(score(config, repeat)).toEqual(card);
  },
);

it("recognizes Product Hunt even when extraction misses the directory flag", async () => {
  const draft = await discover({ url: "producthunt.com" }, fixtures());
  expect(draft.isDirectory).toBe(true);
  expect(draft.competitors.map((c) => c.domain)).toContain("g2.com");
});

it("only retains search-backed product candidates and counts recurring evidence", async () => {
  const deps = fixtures();
  deps.search = async () => [
    { url: "forbes.com", title: "Market report" },
    { url: "neon.tech", title: "Managed Postgres" },
  ];
  vi.mocked(deps.llm)
    .mockResolvedValueOnce(product)
    .mockResolvedValueOnce([
      { id: 1, name: "Neon", url: "neon.tech" },
      { id: 0, name: "Neon", url: "neon.tech" },
      { id: 99, name: "Invented" },
    ]);
  const result = await discover({ url: product.domain }, deps);
  expect(result.competitors).toMatchObject([{ name: "Neon", frequency: 2 }]);
});

it.each([
  "stackoverflow.com/questions/42",
  "stackoverflow.com",
  "tech.substack.com",
  "writer.hashnode.dev",
  "hashnode.dev.com",
  "techcrunch.com",
  "news.ycombinator.com",
  "appwrite.io/blog",
  "appwrite.io/tutorial/start",
  "appwrite.io/guides/setup",
  "appwrite.io/alternatives/supabase",
  "appwrite.io/en/BLOG/story?utm_source=x",
  "blog.appwrite.io",
  "example.org/%62log",
  "github.com/team/project/blob/main/README.md",
])("rejects publisher or article %s before counting", (url) => {
  expect(competitors([urls(url)], product)).toEqual([]);
});

it("removes blocked hits before classification and keeps search IDs aligned", async () => {
  const deps = fixtures();
  const groups = [
    urls(
      "reddit.com",
      "xano.com/blog/best",
      "stackoverflow.com",
      "supabase.com",
      "g2.com",
      "neon.tech",
    ),
    urls(
      "newsletter.substack.com",
      "techcrunch.com",
      "neon.tech/tutorial",
      "neon.tech",
      "neon.tech",
    ),
    urls(
      "github.com/org/tool/issues/1",
      "appwrite.io/alternatives",
      "blog.xano.com",
      "another.dev",
    ),
  ];
  deps.search = async () => groups.shift() ?? [];
  vi.mocked(deps.llm)
    .mockResolvedValueOnce(product)
    .mockResolvedValueOnce([
      { id: 0, name: "Neon", url: "neon.tech" },
      { id: 1, name: "Neon", url: "neon.tech" },
      { id: 2, name: "Neon", url: "neon.tech" },
      { id: 3, name: "Another", url: "another.dev" },
    ]);
  const result = await discover({ url: product.domain }, deps);
  const prompt = vi.mocked(deps.llm).mock.calls[1][0];
  expect(prompt).toContain("official homepage");
  expect(prompt).not.toMatch(
    /reddit|stackoverflow|substack|techcrunch|g2\.com|xano|appwrite|issues|neon\.tech\/tutorial/i,
  );
  expect(result.competitors).toMatchObject([
    { name: "Neon", frequency: 2, selected: true },
    { name: "Another", frequency: 1, selected: false },
  ]);
});

it("only selects one-offs with a grounded direct competitor quote", async () => {
  const deps = fixtures();
  deps.search = vi
    .fn()
    .mockResolvedValueOnce([
      {
        url: "appwrite.io",
        snippet: "Open-source backend platform for web developers",
      },
      { url: "other.dev", title: "Tools for developers" },
      { url: "other.dev", title: "Tools for developers" },
      { url: "github.com/org/sdk", title: "A client SDK" },
    ])
    .mockResolvedValue([]);
  vi.mocked(deps.llm)
    .mockResolvedValueOnce(product)
    .mockResolvedValueOnce([
      {
        id: 0,
        url: "appwrite.io",
        name: "Appwrite",
        directEvidence: "Open-source backend platform",
      },
      {
        id: 1,
        name: "Other",
        url: "other.dev",
        directEvidence: "Invented backend platform",
      },
      { id: 2, name: "Other", url: "other.dev", directEvidence: "" },
    ]);
  const draft = await discover({ url: product.domain }, deps);
  expect(draft.competitors).toMatchObject([
    {
      name: "Appwrite",
      selected: true,
      frequency: 1,
      directEvidence: "Open-source backend platform",
    },
    { name: "Other", selected: false, frequency: 1 },
  ]);
});

it("skips classification when every result is blocked", async () => {
  const deps = fixtures();
  deps.search = async () =>
    urls("hashnode.dev", "supabase.com", "example.com/blog");
  const draft = await discover({ url: product.domain }, deps);
  expect(draft.competitors).toEqual([]);
  expect(deps.llm).toHaveBeenCalledTimes(2);
});

it("keeps legitimate homepage roots and recurring GitHub products", () => {
  const results = competitors(
    [
      urls(
        "github.com/team/db",
        "notstackoverflow.com",
        "xano.com/en-US/",
        "xano.com/blog",
      ),
      urls("github.com/team/db"),
    ],
    product,
  );
  expect(results.map((c) => [c.domain, c.selected])).toEqual([
    ["github.com", true],
    ["notstackoverflow.com", false],
    ["xano.com", false],
  ]);
});

it("targets category-specific homepages and repositories within six queries", async () => {
  const deps = fixtures();
  await discover({ url: product.domain }, deps);
  const queries = vi.mocked(deps.search).mock.calls.map(([q]) => q);
  expect(new Set(queries).size).toBe(6);
  expect(queries.some((q) => q.includes("database authentication"))).toBe(true);
  expect(queries.some((q) => q.includes("site:github.com"))).toBe(true);
  expect(queries.every((q) => !q.includes("-inurl:"))).toBe(true);
});
it("rejects mismatched product names and swapped search IDs", async () => {
  const deps = fixtures();
  deps.search = async () => urls("appwrite.io", "xano.com");
  vi.mocked(deps.llm)
    .mockResolvedValueOnce(product)
    .mockResolvedValueOnce([
      { id: 0, url: "appwrite.io", name: "AWS Amplify" },
      { id: 1, url: "appwrite.io", name: "Appwrite" },
    ]);
  expect((await discover({ url: product.domain }, deps)).competitors).toEqual(
    [],
  );
});

it("uses suggested names for searches only and never invents missing domains", async () => {
  const deps = fixtures();
  vi.mocked(deps.llm).mockResolvedValueOnce({
    ...product,
    searchNames: ["Example", "Example", "Supabase", "Another"],
  });
  deps.search = vi.fn(async () => []);
  const draft = await discover({ url: product.domain }, deps);
  expect(deps.search).toHaveBeenCalledWith("example");
  expect(deps.search).not.toHaveBeenCalledWith("supabase");
  expect(draft.competitors).toEqual([]);
  expect(draft.warnings).toContain(
    "No verified competitors found. Review the product category.",
  );
});

it("counts an official matching repo and homepage once per search", () => {
  const site = { url: "appwrite.io", productName: "Appwrite" };
  const repo = { url: "github.com/appwrite/appwrite", productName: "Appwrite" };
  expect(competitors([[repo, site], [site]], product)).toMatchObject([
    { domain: "appwrite.io", repository: repo.url, frequency: 2 },
  ]);
  expect(competitors([[site, repo]], product)[0].frequency).toBe(1);
  expect(
    competitors(
      [[site, { ...repo, url: "github.com/fork/appwrite" }]],
      product,
    ),
  ).toHaveLength(2);
});
