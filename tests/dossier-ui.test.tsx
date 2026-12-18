import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import Dossier from "@/app/audit/[id]/results/dossier";
import { EvidenceMarkdown } from "@/app/audit/[id]/results/markdown";
import Monitor from "@/app/audit/[id]/run/monitor";
import type { RunConfig } from "@/lib/visibility/types";

const engine = { provider: "gemini", model: "test", temperature: 0 };
const config: RunConfig = {
  brand: { name: "Test", domain: "test.com" },
  competitors: [],
  engines: [engine],
  prompts: [{ id: "1", question: "Question?" }],
};
it("shows consistency only for repeat sampling and disputes for multiple AI engines", () => {
  const single = renderToStaticMarkup(<Dossier config={config} rows={[]} />);
  expect(single).not.toContain("Consistency");
  expect(single).not.toContain("Disputed");
  const multi = renderToStaticMarkup(
    <Dossier
      config={{
        ...config,
        trialsPerQuestion: 2,
        engines: [engine, { ...engine, provider: "groq" }],
      }}
      rows={[]}
    />,
  );
  expect(multi).toContain("Consistency");
  expect(multi).toContain("Disputed");
});
it("shows failed count, retry and dossier access on partial completion", () => {
  const html = renderToStaticMarkup(
    <Monitor
      id="demo"
      initial={{
        status: "partial",
        version: "a",
        name: "Test",
        domain: "test.com",
        results: null,
        start: 1,
        end: 2,
        done: 5,
        total: 5,
        engines: [
          { ...engine, count: 5, total: 5, failed: 1, error: "timeout" },
        ],
      }}
    />,
  );
  expect(html).toContain("4 / 5 saved");
  expect(html).toContain('text-crimson"> · 1 failed');
  expect(html).toContain("/audit/demo/results");
  expect(html).toContain("Retry missing");
});
it("provides six addressable panels and an organic search shortcut for search-only audits", () => {
  const report = renderToStaticMarkup(
    <Dossier
      config={{ ...config, engines: [{ ...engine, provider: "serper" }] }}
      rows={[]}
    />,
  );
  expect(report.match(/role="tab"/g)).toHaveLength(6);
  expect(report.match(/role="tabpanel"/g)).toHaveLength(6);
  expect(report.match(/data-active="true"/g)).toHaveLength(1);
  expect(report).toContain('href="#Search"');
  for (const id of [
    "Overview",
    "Competitors",
    "Questions",
    "Search",
    "Omissions",
    "Next-Steps",
  ]) {
    expect(report).toContain('aria-controls="' + id + '"');
    expect(report).toContain('aria-labelledby="tab-' + id + '"');
  }
});
it("renders markdown structure and clickable links while preserving brand and competitor highlights", () => {
  const html = renderToStaticMarkup(
    <EvidenceMarkdown
      content={[
        "### Strategic Recommendations",
        "",
        "1. **Immediate Fix (Low Effort):** Use **Sourcegraph** instead of Greptile.",
        "2. Consider *Monorepo tooling* like [Nx](https://nx.dev/) or [Bad](javascript:alert(1)).",
        "",
        "| Tool | Focus |",
        "| --- | --- |",
        "| Sourcegraph | Cross-repo |",
      ].join("\n")}
      options={{
        brand: { name: "Greptile", domain: "greptile.com" },
        competitors: [
          { name: "Sourcegraph", domain: "sourcegraph.com" },
          { name: "Nx", domain: "nx.dev" },
        ],
        showBrand: true,
        showCompetitors: true,
      }}
    />,
  );
  expect(html).toContain("<h3");
  expect(html).toContain("Strategic Recommendations");
  expect(html).toContain("<ol");
  expect(html).toContain("<strong");
  expect(html).toContain("<em>Monorepo tooling</em>");
  expect(html).toContain('href="https://nx.dev/"');
  expect(html).not.toContain("javascript:");
  expect(html).toContain("<table");
  expect(html).toContain('<mark class="text-acid bg-transparent">Greptile</mark>');
  expect(html).toContain('<mark class="text-crimson bg-transparent">Sourcegraph</mark>');
  expect(html).toContain('<mark class="text-crimson bg-transparent">Nx</mark>');
});
it("strips Bright Data base64 images and Highlight markers from AI Overview markdown", () => {
  const html = renderToStaticMarkup(
    <EvidenceMarkdown
      content={[
        "Use a [Highlight start] session replay tool [Highlight end] for bugs.",
        "",
        "Sentry Docs ![](data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==) +2",
      ].join("\n")}
      options={{
        brand: { name: "Bugsee", domain: "bugsee.com" },
        competitors: [{ name: "Sentry", domain: "sentry.io" }],
        showBrand: true,
        showCompetitors: true,
      }}
    />,
  );
  expect(html).toContain("Use a session replay tool for bugs.");
  expect(html).not.toContain("Highlight start");
  expect(html).not.toContain("Highlight end");
  expect(html).not.toContain("data:image/png");
  expect(html).not.toContain("iVBORw0KGgo");
  expect(html).toContain('<mark class="text-crimson bg-transparent">Sentry</mark>');
});
it("fixes missing spaces before links, deduplicates chip badges, and shortens opaque Google redirect URLs", () => {
  const html = renderToStaticMarkup(
    <EvidenceMarkdown
      content={[
        "As noted in the[Sentry Guide](https://sentry.io/docs). Sentry Blog \u00A0 +1  Sentry Blog \u00A0 +1",
        "1. Crash Reporting - Bugsee https://www.google.com/url?opi=89978449&q=CAESXwHEIkXXVwAAiT4DQ1ab48XbJZzIh_Fz7BFgs9uJg5FvfDq6ZWPII3YY",
        "2. Docs https://docs.sentry.io/platforms/javascript/session-replay/configuration/very-long-url-slug",
      ].join("\n")}
      options={{
        brand: { name: "Bugsee", domain: "bugsee.com" },
        competitors: [{ name: "Sentry", domain: "sentry.io" }],
        showBrand: true,
        showCompetitors: true,
      }}
    />,
  );
  expect(html).toContain("the <a");
  expect(html.match(/Blog \+1/g)).toHaveLength(1);
  expect(html).toContain("google.com/… ↗");
  expect(html).toContain("docs.sentry.io/platforms/javascript/session-replay…");
  expect(html).not.toContain(">https://www.google.com/url?opi=");
  expect(html).not.toContain(">https://docs.sentry.io/platforms/javascript/session-replay/configuration/very-long-url-slug<");
});

it("keeps the GEO explanation collapsed and averages omissions into the calculation", () => {
  const rows = ["1. Test https://test.com", "Other"].map((answer, i) => ({
    ...engine,
    prompt: "Which tools?",
    promptId: "1",
    trial: (i + 1) as 1 | 2,
    answer,
    id: String(i),
    createdAt: new Date(),
    cacheHit: false,
    attempts: 1,
  }));
  const html = renderToStaticMarkup(
    <Dossier config={{ ...config, trialsPerQuestion: 2 }} rows={rows} />,
  );
  const overview = html.slice(
    html.indexOf("2 successful answers to unbranded questions"),
    html.indexOf("AI visibility"),
  );
  expect(overview).toContain("How it’s scored");
  expect(overview).not.toMatch(/<details[^>]*\bopen\b/);
  expect(overview).toContain("100 points ÷ 2 answers = 50 / 100");
});
