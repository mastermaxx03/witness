import { ProviderError } from "./retry";
import { sanitizeAnswerText } from "../dossier";
import { isOpaqueGoogleRedirect } from "../discovery/domains";

export type BrightDataEngine = "chatgpt" | "perplexity" | "ai-overviews";

export type FetchLike = typeof fetch;
export type SleepLike = (ms: number) => Promise<void>;

interface BrightDataLink {
  url?: string;
  link?: string;
}

interface BrightDataRecord {
  snapshot_id?: string;
  status?: string;
  answer_text?: string;
  answer_text_markdown?: string;
  citations?: BrightDataLink[];
  search_sources?: BrightDataLink[];
  links_attached?: BrightDataLink[];
}

const ENTRY_URL: Record<BrightDataEngine, string> = {
  chatgpt: "https://chatgpt.com/",
  perplexity: "https://www.perplexity.ai/",
  "ai-overviews": "https://www.google.com/",
};

export function isBrightDataProvider(
  provider: string,
): provider is BrightDataEngine {
  return (
    provider === "chatgpt" ||
    provider === "perplexity" ||
    provider === "ai-overviews"
  );
}

export function brightDataDataset(
  engine: BrightDataEngine,
  env: NodeJS.ProcessEnv = process.env,
): string {
  if (engine === "chatgpt") {
    return env.BRIGHTDATA_DATASET_CHATGPT?.trim() || "gd_m7aof0k82r803d5bjm";
  }
  if (engine === "ai-overviews") {
    return env.BRIGHTDATA_DATASET_AI_OVERVIEW?.trim() || "gd_mcswdt6z2elth3zqr2";
  }
  return env.BRIGHTDATA_DATASET_PERPLEXITY?.trim() || "";
}

function rowFor(engine: BrightDataEngine, prompt: string, country = "US") {
  const base = { url: ENTRY_URL[engine], prompt, country };
  if (engine === "chatgpt") return { ...base, web_search: true };
  if (engine === "ai-overviews") return { ...base, hl: "en" };
  return base;
}

function dedupeSources(record: BrightDataRecord): string[] {
  const raw = [
    ...(record.citations ?? []),
    ...(record.search_sources ?? []),
    ...(record.links_attached ?? []),
  ];
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const item of raw) {
    const href = (item?.url ?? item?.link ?? "").trim();
    if (!href || isOpaqueGoogleRedirect(href)) continue;
    let key = href;
    try {
      const parsed = new URL(href);
      key = `${parsed.hostname.replace(/^www\./, "")}${parsed.pathname.replace(/\/$/, "")}`;
    } catch {
      /* Preserve unparseable raw values for deduplication. */
    }
    if (seen.has(key)) continue;
    seen.add(key);
    urls.push(href);
  }
  return urls;
}

export function formatBrightDataAnswer(record: BrightDataRecord = {}): string {
  const raw = (record.answer_text_markdown ?? record.answer_text ?? "").trim();
  if (!raw) return "";
  const text = sanitizeAnswerText(raw);
  const extraUrls = dedupeSources(record).filter((u) => !text.includes(u));
  if (!extraUrls.length) return text;
  // Append bare URLs so citation scoring detects them without leaking source titles into mention counts.
  return `${text}\n\n### Sources\n${extraUrls.map((u) => `- ${u}`).join("\n")}`;
}

async function sleepWithAbort(
  ms: number,
  signal: AbortSignal,
  sleep: SleepLike,
) {
  if (signal.aborted) {
    throw signal.reason ?? new DOMException("Aborted", "AbortError");
  }
  let onAbort: (() => void) | undefined;
  const abortPromise = new Promise<never>((_, reject) => {
    onAbort = () =>
      reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
    signal.addEventListener("abort", onAbort, { once: true });
  });
  try {
    await Promise.race([sleep(ms), abortPromise]);
  } finally {
    if (onAbort) signal.removeEventListener("abort", onAbort);
  }
}

export async function askBrightData({
  engine,
  prompt,
  key,
  datasetId,
  country = "US",
  signal,
  send = fetch,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  maxPolls = 40,
}: {
  engine: BrightDataEngine;
  prompt: string;
  key: string;
  datasetId: string;
  country?: string;
  signal: AbortSignal;
  send?: FetchLike;
  sleep?: SleepLike;
  maxPolls?: number;
}): Promise<string> {
  if (!key.trim() || !datasetId.trim()) {
    throw new ProviderError(400);
  }

  const headers = {
    Authorization: "Bearer " + key.trim(),
    "Content-Type": "application/json",
  };

  const startRes = await send(
    `https://api.brightdata.com/datasets/v3/scrape?dataset_id=${encodeURIComponent(datasetId)}&format=json`,
    {
      method: "POST",
      headers,
      body: JSON.stringify([rowFor(engine, prompt, country)]),
      signal,
      cache: "no-store",
      redirect: "error",
    },
  );

  if (!startRes.ok && startRes.status !== 202) {
    throw new ProviderError(startRes.status);
  }

  let payload = (await startRes.json()) as
    | BrightDataRecord
    | BrightDataRecord[];

  const snapshotId = !Array.isArray(payload) ? payload?.snapshot_id : undefined;
  if (startRes.status === 202 || snapshotId) {
    if (!snapshotId) {
      throw new ProviderError(502);
    }
    let resolved = false;
    for (let attempt = 0; attempt < maxPolls; attempt++) {
      await sleepWithAbort(attempt === 0 ? 5000 : 10000, signal, sleep);
      const pollRes = await send(
        `https://api.brightdata.com/datasets/v3/snapshot/${encodeURIComponent(snapshotId)}?format=json`,
        {
          method: "GET",
          headers,
          signal,
          cache: "no-store",
          redirect: "error",
        },
      );
      if (pollRes.status === 202) continue;
      if (!pollRes.ok) {
        throw new ProviderError(pollRes.status);
      }
      const next = (await pollRes.json()) as
        | BrightDataRecord
        | BrightDataRecord[];
      if (!Array.isArray(next) && next?.status === "running") continue;
      payload = next;
      resolved = true;
      break;
    }
    if (!resolved) {
      throw new ProviderError(504);
    }
  }

  const record = Array.isArray(payload) ? (payload[0] ?? {}) : payload;
  return formatBrightDataAnswer(record);
}
