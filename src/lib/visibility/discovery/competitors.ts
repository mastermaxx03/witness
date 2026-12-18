import type { Competitor, Product, SearchResult } from "../types";
import { normalized } from "../review/rules";
import { domain, websiteUrl } from "./domains";

const blocked = new Set([
  "linkedin.com",
  "reddit.com",
  "facebook.com",
  "x.com",
  "twitter.com",
  "quora.com",
  "instagram.com",
  "youtube.com",
  "vimeo.com",
  "wikipedia.org",
  "wikidata.org",
  "wikimedia.org",
  "fandom.com",
  "tiktok.com",
  "medium.com",
  "dev.to",
  "stackoverflow.com",
  "stackexchange.com",
  "superuser.com",
  "serverfault.com",
  "substack.com",
  "hashnode.com",
  "hashnode.dev",
  "hashnode.dev.com",
  "blogspot.com",
  "wordpress.com",
  "hackernews.com",
  "news.ycombinator.com",
  "techcrunch.com",
  "theverge.com",
  "wired.com",
  "arstechnica.com",
  "venturebeat.com",
  "thenextweb.com",
  "zdnet.com",
  "techradar.com",
  "techrepublic.com",
  "infoworld.com",
  "theregister.com",
  "thenewstack.io",
  "dzone.com",
  "hackernoon.com",
  "freecodecamp.org",
  "geeksforgeeks.org",
  "smashingmagazine.com",
  "sitepoint.com",
  "infoq.com",
  "towardsdatascience.com",
  "forbes.com",
  "gartner.com",
  "thedigitalprojectmanager.com",
  "coursera.org",
  "rockstardeveloperuniversity.com",
  "udemy.com",
  "w3schools.com",
  "npmjs.com",
  "pypi.org",
  "crates.io",
  "news.google.com",
]);
const directories = new Set([
  "g2.com",
  "capterra.com",
  "trustradius.com",
  "producthunt.com",
  "alternativeto.net",
  "getapp.com",
  "softwareadvice.com",
  "trustpilot.com",
]);

export function knownDirectory(host: string) {
  return directories.has(host);
}

function repository(url: URL) {
  const match = url.pathname.match(/^\/([\w-]+)\/([\w.-]+)\/?$/);
  if (
    !match ||
    /^(topics|orgs|users|collections|marketplace|features|sponsors)$/i.test(
      match[1],
    ) ||
    /^(awesome[-_]|awesome$|examples?$|tutorials?$)/i.test(match[2])
  )
    return;
  return "github.com/" + match[1] + "/" + match[2].replace(/\.git$/, "");
}

type Target = Product & { domain: string };

function homepage(url: URL, target: Target) {
  const host = url.hostname;
  const site = domain(url.href);
  // Check raw suffixes too: private suffixes can make a publication look independent.
  const labels = host.split(".");
  if (labels.some((_, i) => blocked.has(labels.slice(i).join(".")))) return;
  if (
    site === target.domain ||
    site === "github.com" ||
    (!target.isDirectory && directories.has(site))
  )
    return;
  if (
    /^(blogs?|learn|guides?|tutorials?|docs|news|community|support|help|forum|articles?)\./i.test(
      host,
    )
  )
    return;
  // Only homepage and locale roots. Never promote a post to its parent domain.
  if (!/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/?)?$/i.test(url.pathname)) return;
  return site;
}

function identity(hit: SearchResult, target: Target) {
  try {
    const url = websiteUrl(hit.url);
    if (url.hostname !== "github.com") {
      const site = homepage(url, target);
      return site ? { site } : undefined;
    }
    const repo = repository(url);
    if (
      !repo ||
      repo.split("/").pop()?.toLowerCase() === target.name.toLowerCase() ||
      repo.toLowerCase() ===
        target.repository
          ?.toLowerCase()
          .replace(/^https?:\/\//, "")
          .replace(/(?:\.git)?\/?$/, "")
    )
      return;
    const site = hit.homepage
      ? homepage(websiteUrl(hit.homepage), target)
      : undefined;
    if (hit.homepage && !site) return;
    return { repo, site };
  } catch {
    return;
  }
}

function repoMatchesBrand(repo: string | undefined, name: string) {
  if (!repo) return false;
  const [owner, project] = repo.toLowerCase().split("/").slice(1);
  if (!owner || !project) return false;
  const compact = name.replace(/[^a-z0-9]/g, "");
  return (
    (owner === name ||
      (compact.length > 0 && owner.startsWith(compact))) &&
    project === name
  );
}

export function eligibleHit(hit: SearchResult, target: Target) {
  return Boolean(identity(hit, target));
}

export function competitors(searches: SearchResult[][], target: Target) {
  const candidates = new Map<string, Competitor>();
  const verified = new Map<string, string>();
  const groups = searches.map((results) =>
    results.flatMap((hit) => {
      const ref = identity(hit, target);
      if (!ref) return [];
      if (ref.repo && ref.site) verified.set(ref.repo.toLowerCase(), ref.site);
      return [{ hit, ...ref }];
    }),
  );
  // Infer a pairing when product name, domain label, brand org and repo agree.
  // Unrelated third-party forks stay separate.
  const sites = new Map<string, Set<string>>();
  for (const { hit, site, repo } of groups.flat()) {
    const name = hit.productName?.toLowerCase();
    if (!site || repo || !name || site.split(".")[0] !== name) continue;
    const domains = sites.get(name) ?? new Set<string>();
    domains.add(site);
    sites.set(name, domains);
  }
  for (const { hit, repo } of groups.flat()) {
    const name = hit.productName?.toLowerCase();
    const key = repo?.toLowerCase();
    if (!name || !key || !repoMatchesBrand(repo, name) || verified.has(key))
      continue;
    const domains = sites.get(name);
    if (domains?.size === 1) verified.set(key, [...domains][0]);
  }
  for (const group of groups) {
    const seen = new Set<string>();
    for (const { hit, repo, site } of group) {
      const repoId = repo?.toLowerCase();
      const host = site ?? (repoId && verified.get(repoId));
      const key = host ?? repoId!;
      const item: Competitor = candidates.get(key) ?? {
        name:
          hit.productName || (host ? host.split(".")[0] : repo!.split("/")[2]),
        domain: host ?? "github.com",
        frequency: 0,
        selected: false,
      };
      if (repo) item.repository = repo;
      if (hit.productName) item.name = hit.productName;
      if (hit.directEvidence) item.directEvidence = hit.directEvidence;
      if (!seen.has(key)) item.frequency++;
      seen.add(key);
      item.selected = item.frequency >= 2 || Boolean(item.directEvidence);
      candidates.set(key, item);
    }
  }
  return dedupeCompetitors([...candidates.values()])
    .sort(
      (a, b) =>
        b.frequency - a.frequency ||
        Number(b.selected) - Number(a.selected) ||
        a.name.localeCompare(b.name),
    )
    .slice(0, 10);
}

function disambiguateRepo(item: Competitor) {
  if (!item.repository) return item;
  const slug = item.repository.replace(/^github\.com\//i, "");
  return { ...item, name: `${item.name} (${slug})` };
}

export function dedupeCompetitors(items: Competitor[]): Competitor[] {
  const result: Competitor[] = [];
  const byName = new Map<string, Competitor>();
  const byLocation = new Map<string, Competitor>();

  for (const raw of items) {
    let item = { ...raw };
    const nameKey = normalized(item.name);
    const locationKey = normalized(item.repository || item.domain);
    const byLoc = locationKey ? byLocation.get(locationKey) : undefined;
    const bySameName = !byLoc && nameKey ? byName.get(nameKey) : undefined;
    let existing = byLoc ?? bySameName;

    if (bySameName && nameKey) {
      const itemIsOtherRepo =
        item.domain === "github.com" &&
        Boolean(item.repository) &&
        !repoMatchesBrand(item.repository, nameKey);
      const existingIsOtherRepo =
        bySameName.domain === "github.com" &&
        Boolean(bySameName.repository) &&
        !repoMatchesBrand(bySameName.repository, nameKey);

      if (itemIsOtherRepo && !existingIsOtherRepo) {
        item = disambiguateRepo(item);
        existing = undefined;
      } else if (existingIsOtherRepo && !itemIsOtherRepo) {
        const renamed = disambiguateRepo(bySameName);
        bySameName.name = renamed.name;
        byName.delete(nameKey);
        byName.set(normalized(bySameName.name), bySameName);
        existing = undefined;
      }
    }

    if (existing) {
      if (existing.domain === "github.com" && item.domain !== "github.com") {
        existing.domain = item.domain;
      }
      if (item.repository && !existing.repository) {
        existing.repository = item.repository;
      }
      if (item.directEvidence && !existing.directEvidence) {
        existing.directEvidence = item.directEvidence;
      }
      existing.frequency = Math.max(existing.frequency, item.frequency);
      existing.selected = existing.selected || item.selected;
      if (nameKey && existing !== byLoc) byName.set(nameKey, existing);
      byLocation.set(
        normalized(existing.repository || existing.domain),
        existing,
      );
      if (locationKey) byLocation.set(locationKey, existing);
      continue;
    }

    const finalNameKey = normalized(item.name);
    result.push(item);
    if (finalNameKey) byName.set(finalNameKey, item);
    if (locationKey) byLocation.set(locationKey, item);
  }

  return result;
}
