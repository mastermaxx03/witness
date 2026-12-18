import type { Brand, RunConfig, TrialResult } from "./types";
import { matcher, visibleText } from "./scorer/mentions";
import { rank } from "./scorer/rank";
import { organic, isAnswer } from "./dossier";

function cites(text: string, brand: Brand) {
  const domain = brand.domain.toLowerCase().replace(/^www\./, "");
  const urls =
    text.match(
      /https?:\/\/[^\s<>"\])]+|(?<![\w.@/-])(?:[\w-]+\.)+[a-z]{2,}(?:[/?#][^\s<>"\])]*)?/gi,
    ) ?? [];
  return urls.some((raw) => {
    try {
      const host = new URL(
        /^https?:/i.test(raw) ? raw : "https://" + raw,
      ).hostname.replace(/\.$/, "");
      return host === domain || host.endsWith("." + domain);
    } catch {
      return false;
    }
  });
}
export function geo(config: RunConfig, rows: TrialResult[]) {
  const { brand, competitors } = config;
  const target = matcher(brand);
  const brands = [brand, ...competitors];
  const answers = rows
    .filter(isAnswer)
    .filter(
      (r) =>
        r.provider !== "serper" &&
        !brands.some((b) => matcher(b).test(r.prompt) || cites(r.prompt, b)),
    )
    .map((r) => {
      const text = visibleText(r.answer);
      const mentioned = target.test(text);
      const position = mentioned ? rank(text, target) : null;
      const cited = cites(r.answer, brand);
      const bonus =
        position === 1
          ? 30
          : position && position <= 3
            ? 20
            : position && position <= 5
              ? 10
              : 0;
      const points = mentioned ? 55 + bonus + (cited ? 15 : 0) : 0;
      const rivals = competitors
        .filter((c) => matcher(c).test(text))
        .map((c) => c.name);
      return {
        promptId: r.promptId,
        question: r.prompt,
        model: r.model,
        provider: r.provider,
        trial: r.trial,
        mentioned,
        position,
        cited,
        points,
        rivals,
      };
    });
  return {
    value: answers.length
      ? answers.reduce((sum, a) => sum + a.points, 0) / answers.length
      : null,
    answers,
  };
}
export function displayGeo(value: number | null) {
  return value === null ? "—" : String(+value.toFixed(1));
}

export function nextSteps(
  config: RunConfig,
  rows: TrialResult[],
  answers = geo(config, rows).answers,
) {
  const search = organic(rows, config.brand);
  const gap = search.total > 0 && !search.owned;
  const steps: {
    title: string;
    action: string;
    evidence: { question: string; detail: string; href?: string }[];
  }[] = [];
  const auditGap =
    "No owned results in " + search.total + " Google top 10 searches.";
  const ref = (a: (typeof answers)[number]) =>
    a.provider + " / " + a.model + " · trial " + a.trial;
  const omitted = answers.filter((a) => !a.mentioned && a.rivals.length);
  if (gap && omitted.length)
    steps.push({
      title: "Publish a direct comparison",
      action:
        auditGap +
        " Open each use-case page with a direct answer in the first 30%. Compare measured features in a sourced benchmark table, quote a customer or expert, and add relevant FAQPage or SoftwareApplication JSON-LD.",
      evidence: omitted.map((a) => ({
        question: a.question,
        detail:
          ref(a) +
          " · Omitted " +
          config.brand.name +
          " · Featured " +
          a.rivals.join(", "),
      })),
    });
  if (gap && search.third)
    steps.push({
      title: "Check third-party comparisons",
      action:
        auditGap +
        " Claim the listings below or request corrections to pricing, capabilities and links on the comparison pages.",
      evidence: search.matches
        .filter((m) => !m.owned)
        .map((m) => ({
          question: m.answer.prompt,
          detail: "Google #" + m.position + " · " + m.host,
          href: m.href,
        })),
    });
  const partial = answers.filter(
    (a) => a.mentioned && (a.position !== 1 || !a.cited),
  );
  if (partial.length)
    steps.push({
      title: "Strengthen the supporting evidence",
      action:
        "Update the relevant product or docs page with verifiable statistics, cited benchmarks and an attributed quote. Set dateModified after substantive edits and avoid keyword repetition.",
      evidence: partial.map((a) => ({
        question: a.question,
        detail:
          ref(a) +
          " · " +
          (a.position ? "#" + a.position : "Unranked") +
          " · " +
          (a.cited ? "Owned citation" : "No owned citation"),
      })),
    });
  const mixed = answers.filter((a) =>
    answers.some(
      (b) =>
        a.promptId === b.promptId &&
        a.provider === b.provider &&
        a.model === b.model &&
        a.mentioned !== b.mentioned,
    ),
  );
  if ((config.trialsPerQuestion ?? 1) > 1 && mixed.length)
    steps.push({
      title: "Resolve inconsistent positioning",
      action:
        "Align the category and differentiators across owned docs and comparison pages. Rerun the same questions after publishing.",
      evidence: mixed.map((a) => ({
        question: a.question,
        detail: ref(a) + (a.mentioned ? " · Mentioned" : " · Omitted"),
      })),
    });
  return steps;
}
