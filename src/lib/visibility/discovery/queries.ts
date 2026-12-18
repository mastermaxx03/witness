import type { Product } from "../types";

// Search the vocabulary vendors use on their homepages, not listicle titles.
const categories: [RegExp, string[]][] = [
  [
    /\bbaas\b|backend[- ]as[- ]a[- ]service|backend (platform|development|infrastructure)|firebase alternative/i,
    [
      "backend platform database authentication storage realtime",
      "open source backend platform self hosted auth database",
      "serverless app backend database auth functions pricing",
      'site:github.com "backend as a service" self hosted database authentication',
    ],
  ],
  [
    /project management|issue tracking|project tracking/i,
    [
      'issue tracking project management software teams "get started"',
      "product roadmap sprint planning issue tracker pricing",
      "open source project management issue tracking platform",
    ],
  ],
  [
    /observability|application performance monitoring/i,
    [
      "observability platform logs metrics traces pricing",
      'application performance monitoring distributed tracing "start free"',
    ],
  ],
  [
    /billing|subscription management/i,
    [
      "subscription billing platform metering invoicing API pricing",
      'usage based billing software payments "get started"',
    ],
  ],
  [
    /code editor|coding assistant|ai ide/i,
    [
      "AI code editor coding agent download",
      "AI pair programming code completion IDE pricing",
    ],
  ],
];

function terms(value: string) {
  return value
    .replace(/[^\p{L}\p{N}+# ]/gu, " ")
    .trim()
    .split(/\s+/)
    .slice(0, 9)
    .join(" ");
}

export function competitorQueries(
  target: Product & { domain: string },
  suggestions: string[] = [],
) {
  const category = terms(target.category);
  const specific = target.isDirectory
    ? [
        "launch your product discover new startups",
        "software directory submit your product",
      ]
    : (categories.find(([pattern]) => pattern.test(target.category))?.[1] ??
      []);
  // Navigational searches recover homepages when category results are mostly articles.
  // Suggestions never become candidates without actual search evidence.
  const names = new Set(suggestions.map((name) => terms(name).toLowerCase()));
  const navigational = [...names]
    .filter((name) => name && name !== terms(target.name).toLowerCase())
    .slice(0, 3);
  const queries = new Set([
    ...specific.slice(0, 2),
    ...target.useCases
      .slice(0, 1)
      .map((use) => terms(use) + " software official website"),
    ...navigational,
    ...specific.slice(2),
    category + " platform official website",
    terms(target.name) + " alternative " + category,
    ...target.useCases.map((use) => category + " " + terms(use)),
  ]);
  // Exclude article URLs locally. Serper can treat negative operators as topic keywords.
  return [...queries].slice(0, 6);
}
