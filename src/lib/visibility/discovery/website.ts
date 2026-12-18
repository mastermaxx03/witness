import { load } from "cheerio";
import type { DiscoveryDependencies } from "../types";
import { websiteUrl } from "./domains";
import { ServiceError } from "./errors";

// Live adapters must also verify resolved addresses before connecting.
export async function website(
  input: string,
  fetch: DiscoveryDependencies["fetch"],
  warnings: string[],
) {
  const homeUrl = websiteUrl(input);
  const home = homeUrl.origin;
  const homeHost = homeUrl.hostname.replace(/^www\./, "");
  const pages = new Set([home + "/"]);
  const texts: string[] = [];
  let firstError: unknown;
  for (const page of pages) {
    try {
      const response = await fetch(page, {
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok || response.redirected) {
        throw new ServiceError("Site returned HTTP " + response.status);
      }
      const $ = load((await response.text()).slice(0, 500000));
      $("script,style,noscript,svg,template").remove();
      $("a[href]").each((_, link) => {
        if (pages.size >= 5) return false;
        try {
          const url = new URL($(link).attr("href")!, page);
          if (
            url.protocol === homeUrl.protocol &&
            url.hostname.replace(/^www\./, "") === homeHost &&
            /^\/(products?|solutions?|features?|use-cases?)(\/|$)/i.test(
              url.pathname,
            )
          )
            pages.add(url.origin + url.pathname.replace(/\/$/, ""));
        } catch {
          /* Skip broken links. */
        }
      });
      $("nav,footer").remove();
      texts.push($("body").text().replace(/\s+/g, " ").trim().slice(0, 10000));
    } catch (error) {
      firstError ??= error;
      warnings.push("Could not read " + page);
    }
  }
  if (!texts.join("").trim()) {
    if (firstError instanceof ServiceError) throw firstError;
    const err =
      firstError && typeof firstError === "object"
        ? (firstError as { code?: unknown; cause?: { code?: unknown } })
        : undefined;
    const code = String(err?.code ?? err?.cause?.code ?? "");
    if (code === "ENOTFOUND" || code === "EAI_AGAIN") {
      throw new ServiceError("Could not resolve domain " + homeUrl.hostname);
    }
    if (
      (firstError instanceof Error && firstError.name === "TimeoutError") ||
      code === "UND_ERR_CONNECT_TIMEOUT" ||
      code === "ETIMEDOUT"
    ) {
      throw new ServiceError("Timed out reading " + homeUrl.hostname);
    }
    if (code === "ECONNREFUSED" || code === "ECONNRESET") {
      throw new ServiceError("Could not reach " + homeUrl.hostname);
    }
    throw new ServiceError(
      "Insufficient website content from " + homeUrl.hostname,
    );
  }
  return texts.join("\n");
}
