import { parse } from "tldts";

export function websiteUrl(input: string) {
  const value = input.trim();
  const url = new URL(value.includes("://") ? value : "https://" + value);
  const host = url.hostname.replace(/\.$/, "");
  const info = parse(host, { allowPrivateDomains: true });
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.port ||
    !info.domain ||
    (!info.isIcann && !info.isPrivate) ||
    info.isIp
  )
    throw Error("Expected a public website URL");
  url.hostname = host;
  return url;
}

export function domain(input: string) {
  const host = websiteUrl(input).hostname;
  for (const product of [
    "firebase.google.com",
    "cloud.google.com",
    "aws.amazon.com",
  ]) {
    if (host === product || host.endsWith("." + product)) return product;
  }
  return parse(host, { allowPrivateDomains: true }).domain!;
}

export function isOpaqueGoogleRedirect(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    return (
      host === "google.com" &&
      (parsed.pathname === "/url" || parsed.pathname === "/goto")
    );
  } catch {
    return false;
  }
}

export function resolveSerperUrl(link: string, displayedLink?: string): string {
  const parsed = new URL(link);
  if (!isOpaqueGoogleRedirect(parsed.href)) return parsed.href;

  const target =
    parsed.searchParams.get("q") || parsed.searchParams.get("url") || "";
  if (/^https?:\/\//i.test(target)) {
    try {
      return new URL(target).href;
    } catch {
      /* Fall back to displayedLink when query target is malformed. */
    }
  }

  if (displayedLink) {
    const parts = displayedLink
      .split("›")
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length) {
      try {
        const head = /^https?:\/\//i.test(parts[0])
          ? parts[0]
          : "https://" + parts[0];
        const base = new URL(head);
        const segments: string[] = [];
        for (const seg of parts.slice(1)) {
          if (seg.includes("...") || seg.includes("…") || /\s/.test(seg)) break;
          segments.push(encodeURIComponent(seg));
        }
        const basePath = base.pathname === "/" ? "" : base.pathname.replace(/\/$/, "");
        const suffix = segments.length ? "/" + segments.join("/") : "/";
        return new URL((basePath + suffix) || "/", base.origin).href;
      } catch {
        /* Fall back to original href if displayedLink cannot be parsed. */
      }
    }
  }

  return parsed.href;
}
