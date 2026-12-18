import { getDomain } from "tldts";
import type { Brand, Engine, TrialAnswer, TrialResult } from "./types";
import { matcher, visibleText } from "./scorer/mentions";
import { rank } from "./scorer/rank";

export const engineId = (e: Engine) => JSON.stringify([e.provider, e.model]);
export const isAnswer = (r: TrialResult): r is TrialAnswer => "answer" in r;
export function sanitizeAnswerText(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/[\u2060\u00A0]/g, " ")
    .replace(/(^|\n)[ \t]*!\[[^\]]*\]\(data:[^)]*\)[ \t]*/gi, "$1")
    .replace(/[ \t]*!\[[^\]]*\]\(data:[^)]*\)[ \t]*(?=[.,;:!?)]|$)/gi, "")
    .replace(/[ \t]*!\[[^\]]*\]\(data:[^)]*\)[ \t]*/gi, " ")
    .replace(/(^|\n)[ \t]*\\?\[Highlight (?:start|end)\\?\][ \t]*/gi, "$1")
    .replace(/[ \t]*\\?\[Highlight (?:start|end)\\?\][ \t]*(?=[.,;:!?)]|$)/gi, "")
    .replace(/[ \t]*\\?\[Highlight (?:start|end)\\?\][ \t]*/gi, " ")
    .replace(/([a-z0-9])(\[[^\]]+\]\([^)]+\))/gi, "$1 $2")
    .replace(/(?<=\S)[ \t]{2,}(?=\S)/g, " ")
    .replace(/(\b[^\n]{2,35}?\s+\+\d+)[ \t]+\1\b/g, "$1")
    .replace(/^[ \t]*[-*]\s+https?:\/\/(?:www\.)?google\.com\/(?:goto|url)\?[^\s]+[ \t]*$/gim, "")
    .replace(/\n{2,}###\s+Sources\s*$/i, "")
    .replace(/^(\s*\d+)\\([.)])/gm, "$1$2")
    .trim();
}
export function cell(rows: TrialResult[], brand: Brand) {
  const pattern = matcher(brand);
  const texts = rows.filter(isAnswer).map((t) => visibleText(t.answer));
  const hits = texts.filter((t) => pattern.test(t));
  return {
    count: texts.length,
    hits: hits.length,
    rank: hits.length === 1 ? rank(hits[0], pattern) : null,
  };
}
export function disputed(cells: ReturnType<typeof cell>[]) {
  const valid = cells.filter((c) => c.count);
  return valid.some((c) => c.hits > 0) && valid.some((c) => !c.hits);
}
export function organic(rows: TrialResult[], brand: Brand) {
  const answers = rows.filter((r) => r.provider === "serper").filter(isAnswer);
  const pattern = matcher(brand);
  const domains = new Map<
    string,
    { appearances: number; searches: Set<TrialAnswer> }
  >();
  const matches = answers.flatMap((a) =>
    a.answer.split("\n").flatMap((line) => {
      const m = line.match(/^(\d+)\. (.+) (https?:\/\/\S+)$/);
      if (!m || +m[1] > 10 || +m[1] < 1) return [];
      let host: string;
      try {
        host = new URL(m[3]).hostname.toLowerCase();
      } catch {
        return [];
      }
      const root = getDomain(host, { allowPrivateDomains: true }) || host;
      const stats = domains.get(root) ?? {
        appearances: 0,
        searches: new Set<TrialAnswer>(),
      };
      stats.appearances++;
      stats.searches.add(a);
      domains.set(root, stats);
      const domain = brand.domain.toLowerCase().replace(/^www\./, "");
      const owned = host === domain || host.endsWith("." + domain);
      const title = pattern.test(visibleText(m[2]));
      return owned || title
        ? [
            {
              answer: a,
              position: +m[1],
              label: m[2],
              href: m[3],
              host,
              owned,
              title,
            },
          ]
        : [];
    }),
  );
  const count = (subset: typeof matches) =>
    new Set(subset.map((m) => m.answer)).size;
  const first = answers.flatMap((a) => {
    const positions = matches
      .filter((m) => m.answer === a && m.title)
      .map((m) => m.position);
    return positions.length ? [Math.min(...positions)] : [];
  });
  return {
    topDomains: [...domains]
      .map(([domain, stats]) => ({
        domain,
        appearances: stats.appearances,
        searches: stats.searches.size,
      }))
      .sort(
        (a, b) =>
          b.appearances - a.appearances ||
          b.searches - a.searches ||
          a.domain.localeCompare(b.domain),
      )
      .slice(0, 10),
    total: answers.length,
    matches,
    owned: count(matches.filter((m) => m.owned)),
    third: count(matches.filter((m) => !m.owned)),
    titles: first.length,
    average: first.length ? first.reduce((a, b) => a + b) / first.length : null,
  };
}
