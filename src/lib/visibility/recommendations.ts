import type { Brand, RunConfig, TrialResult } from "./types";
import { matcher } from "./scorer/mentions";
import { isAnswer } from "./dossier";
import { websiteUrl } from "./discovery/domains";

// Formatting identifies a candidate. An independent signal must establish its role.
const productDescription =
  /^(?:(?:it|this)\s+)?(?:(?:is|provides|offers)\s+)?(?:an?|the)\s+(?:[\w-]+\s+){0,5}(?:software|tool|platform|service|app|provider|suite|system|solution|database|engine|alternative|CRM|CMS|marketplace)\b/i;
const endorsement =
  /^(?:(?:i|we)(?:'d| would)?\s+)?(?:recommend(?:ations?)?|suggest|choose|consider|try|pick|top (?:picks|recommendations)|recommended (?:tools|products))\b[:\s*]*/i;
const column =
  /^(?:(?:recommended|suggested|preferred)\s+)?(?:product|vendor|software|tool|platform|app|provider|service|solution)s?$|^(?:consider|recommended|recommendation|our pick)\.*$/i;
const clean = (s: string) =>
  s
    .replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g, "$1")
    .replace(/\*\*|__|`/g, "")
    .trim();
const key = (s: string) => s.toLowerCase().replace(/[^\p{L}\d]/gu, "");

export function recommendations(text: string, known: Brand[]) {
  const excluded = known.map(matcher);
  const found = new Map<string, Brand>();
  function add(label: string, domain = "") {
    const name = clean(label)
      .replace(endorsement, "")
      .split(/\s+\(|\s+[—–-]\s+|:\s+/)[0]
      .replace(/[:.,;!]+$/, "")
      .trim();
    if (
      !name ||
      name.length > 55 ||
      name.split(/\s+/).length > 6 ||
      excluded.some((test) => test.test(name))
    )
      return;
    if (!/^[\p{L}\d][\p{L}\d.+&'’ -]*$/u.test(name) || !/[\p{L}]/u.test(name))
      return;
    if (
      !domain &&
      ((!/\p{Lu}/u.test(name) && !/[\d.+-]/.test(name)) ||
        /\s[a-z]{2,}\b/.test(name))
    )
      return;
    const id = name.toLowerCase();
    if (domain || !found.has(id)) found.set(id, { name, domain });
  }
  let productColumn = -1;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (line.startsWith("|")) {
      const cells = line.slice(1).replace(/\|$/, "").split("|").map(clean);
      if (productColumn < 0)
        productColumn = cells.findIndex((c) => column.test(c));
      else if (cells[productColumn] && !/^[: -]+$/.test(cells[productColumn])) {
        for (const item of cells[productColumn].split(/\s*(?:\/|,|\bor\b)\s*/i))
          add(item);
      }
      continue;
    }
    productColumn = -1;
    const lead = line.replace(/^(?:#{1,6}\s+)?(?:(?:\d+[.)]|[-*•])\s+)?/, "");
    const plain = clean(lead);
    if (
      /\b(?:avoid|not recommended|do not recommend|don't recommend|not suitable|no longer recommend)\b/i.test(
        plain,
      )
    )
      continue;
    // A linked product must match the host or repository, not just the link label.
    const link = lead.match(/^(?:\*\*|__)?\[([^\]]+)\]\((https?:\/\/[^)]+)\)/);
    if (link) {
      try {
        const url = websiteUrl(link[2]);
        const host = url.hostname.replace(/^www\./, "");
        const identity =
          host === "github.com"
            ? url.pathname.split("/")[2]
            : host.split(".")[0];
        const label = key(link[1]);
        if (identity && [key(identity), key(host)].includes(label))
          add(link[1], host);
      } catch {
        /* Ignore malformed model links. */
      }
      continue;
    }
    if (endorsement.test(plain)) {
      // A fully styled imperative heading alone ("Choose Your Plan") is not a pick.
      if (/^(?:\*\*|__)[^*]+(?:\*\*|__)$/.test(lead)) continue;
      const rest = lead.split(/\s+(?:for|if|when|because|to)\s+/i)[0];
      for (const match of rest.matchAll(/(?:\*\*|__)(.+?)(?:\*\*|__)/g))
        if (!match[1].endsWith(":")) add(match[1]);
      if (rest.includes("**") || rest.includes("__")) continue;
      const direct = plain
        .replace(endorsement, "")
        .split(/\s+(?:for|if|when|because|to)\s+|[,:;]|\s+[—–-]\s+/i)[0];
      for (const name of direct.split(/\s+(?:or|and)\s+/i))
        if (!/\s[a-z]+\b/.test(name)) add(name);
      continue;
    }
    const bold = lead.match(/^(?:\*\*|__)(.+?)(?:\*\*|__)/);
    const candidate = bold?.[1] ?? plain.split(/\s+[–—-]\s+|:\s+|\s+is\s+/)[0];
    const description = plain.slice(candidate.length).replace(/^[\s:–—-]+/, "");
    // A colon inside bold markup usually introduces a property of the previous product.
    // Require the product itself to be the subject when the line is a field.
    const field = bold?.[1].endsWith(":") || plain.startsWith(candidate + ":");
    const predicate = /^(?:is|offers|provides)\s/i.test(description);
    if (
      (bold || lead !== line) &&
      (!field || predicate) &&
      productDescription.test(description)
    )
      add(candidate);
  }
  return [...found.values()];
}
export function recommendationIndex(config: RunConfig, rows: TrialResult[]) {
  const known = [config.brand, ...config.competitors];
  const products = new Map<string, Brand>();
  const evidence = new Map<TrialResult, Set<string>>();
  for (const row of rows.filter(isAnswer)) {
    if (row.provider === "serper") continue;
    const names = new Set<string>();
    for (const b of recommendations(row.answer, known)) {
      const key = b.name.toLowerCase();
      if (!products.has(key) || b.domain) products.set(key, b);
      names.add(key);
    }
    evidence.set(row, names);
  }
  return {
    products: [...products.values()],
    count: (subset: TrialResult[], brand: Brand) =>
      subset.filter((r) => evidence.get(r)?.has(brand.name.toLowerCase()))
        .length,
  };
}
