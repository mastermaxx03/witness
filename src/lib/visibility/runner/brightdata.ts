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
    return (
      env.BRIGHTDATA_DATASET_AI_OVERVIEW?.trim() || "gd_mcswdt6z2elth3zqr2"
    );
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

type BrightRequest = {
  engine: BrightDataEngine;
  prompt: string;
  key: string;
  datasetId: string;
  country?: string;
  signal: AbortSignal;
  send?: FetchLike;
};

export async function submitBrightData({
  engine,
  prompt,
  key,
  datasetId,
  country = "US",
  signal,
  send = fetch,
}: BrightRequest): Promise<{ snapshotId: string } | { answer: string }> {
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

  // A returned snapshot is authoritative, even alongside an error status.
  const data = await startRes.json().catch(() => null);
  const record: BrightDataRecord = Array.isArray(data) ? data[0] : data;
  if (record?.snapshot_id) return { snapshotId: record.snapshot_id };
  if (!startRes.ok) throw new ProviderError(startRes.status);
  if (!record || startRes.status === 202) throw new ProviderError(502);
  return { answer: formatBrightDataAnswer(record) };
}

export async function pollBrightData(
  snapshotId: string,
  key: string,
  signal: AbortSignal,
  send: FetchLike = fetch,
): Promise<string | null> {
  const res = await send(
    "https://api.brightdata.com/datasets/v3/snapshot/" +
      encodeURIComponent(snapshotId) +
      "?format=json",
    {
      method: "GET",
      headers: { Authorization: "Bearer " + key.trim() },
      signal,
      cache: "no-store",
      redirect: "error",
    },
  );
  if (res.status === 202) return null;
  if (!res.ok) throw new ProviderError(res.status);
  const data = await res.json();
  const record: BrightDataRecord = Array.isArray(data) ? data[0] : data;
  if (["running", "building", "pending"].includes(record?.status ?? ""))
    return null;
  return formatBrightDataAnswer(record);
}

// For the standalone adapter. Hosted audits checkpoint each operation separately.
export async function askBrightData({
  sleep = (ms) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
  maxPolls = 40,
  ...input
}: BrightRequest & { sleep?: SleepLike; maxPolls?: number }) {
  const result = await submitBrightData(input);
  if ("answer" in result) return result.answer;
  for (let i = 0; i < maxPolls; i++) {
    await sleepWithAbort(i === 0 ? 5000 : 10000, input.signal, sleep);
    const answer = await pollBrightData(
      result.snapshotId,
      input.key,
      input.signal,
      input.send,
    );
    if (answer !== null) return answer;
  }
  throw new ProviderError(504);
}
