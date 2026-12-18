"use client";
import { Indicator } from "../../waiting";
import { BrandIcon } from "@/components/brand-icon";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Progress } from "@/lib/visibility/runner/store";
const labels: Record<string, string> = {
  gemini: "Gemini",
  serper: "Google Search",
  openai: "OpenAI",
  groq: "Groq",
  chatgpt: "ChatGPT",
  perplexity: "Perplexity",
  "ai-overviews": "Google AI Overviews",
};
export default function Monitor({
  initial,
  id,
}: {
  initial: Progress;
  id: string;
}) {
  const [data, set] = useState(initial);
  const [now, tick] = useState(initial.start);
  const [error, warn] = useState("");
  const [retry, requestRetry] = useState<number | null>(null);
  const { status, start, end, name, done, total, engines, results } = data;
  const finished = end !== null && retry === null;
  useEffect(() => {
    if (finished) return;
    const clock = setInterval(() => tick(Date.now()), 1000);
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const url = "/audit/" + id + "/run/status";
    async function refresh() {
      try {
        const response = await fetch(url, { cache: "no-store" });
        if (!response.ok) throw Error();
        const next: Progress = await response.json();
        if (!active) return;
        if (!next || next.version !== initial.version) {
          warn("Settings changed. Reload this page.");
          return;
        }
        if (retry === null || !next.end || next.start !== retry) {
          set(next);
          if (next.status !== "review") warn("");
          if (next.end) {
            requestRetry(null);
            return;
          }
        }
      } catch {
        if (active) warn("Reconnecting to your saved audit…");
      }
      if (active) timer = setTimeout(refresh, 5000);
    }
    if (initial.status === "review" || retry !== null) {
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          version: initial.version,
          retry: retry !== null,
        }),
      })
        .then(async (res) => {
          if (!res.ok) throw Error();
          const next = await res.json();
          if (active && next?.version !== initial.version) {
            warn("Settings changed. Reload this page.");
            return;
          }
          if (active && next?.end && (retry === null || next.start !== retry)) {
            set(next);
            requestRetry(null);
          }
        })
        .catch(() => {
          if (active) {
            warn("Could not confirm execution. Reload to check progress.");
            requestRetry(null);
          }
        });
    }
    timer = setTimeout(refresh, 2000);
    return () => {
      active = false;
      clearTimeout(timer);
      clearInterval(clock);
    };
  }, [finished, id, initial, retry]);
  const elapsed = Math.max(0, Math.floor(((end ?? now) - start) / 1000));
  const caption = "font-mono uppercase text-[11px] tracking-[.14em] text-ash";
  return (
    <main className="max-w-2xl mx-auto px-6 py-16 sm:py-24">
      <div className={caption + " flex justify-between gap-4"}>
        <span>Case file // 03</span>
        <span className="break-all">
          <BrandIcon domain={data.domain} size={24} />
          {name}
        </span>
      </div>
      <h1 className="font-serif text-5xl sm:text-6xl mt-6">
        {!finished
          ? "Running your audit."
          : status === "completed"
            ? "Audit complete."
            : status === "partial"
              ? "Partial results."
              : "Audit unsuccessful."}
      </h1>
      <div
        className={caption + " mt-10 flex justify-between"}
        aria-live="polite"
      >
        <span>
          {done} / {total} queries processed
        </span>
        <span>
          {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}
        </span>
      </div>
      <div className="h-1 bg-hairline mt-3 mb-6">
        <div
          className="h-full bg-chalk"
          style={{ width: (100 * done) / total + "%" }}
        />
      </div>
      {!finished && (
        <div
          className="border-b border-hairline py-4 text-sm text-ash"
          role="status"
        >
          {status === "review"
            ? "Loading your reviewed questions…"
            : done === total
              ? "Calculating visibility and preparing your dossier…"
              : "Collecting and saving responses as each engine finishes."}
        </div>
      )}
      {!finished && status === "running" && (
        <p className="text-sm text-ash mt-4 mb-6">
          Your audit is running in the background. You can close this tab and
          return through{" "}
          <Link href="/audit#recent" className="text-chalk underline">
            Recent audits
          </Link>
          .
        </p>
      )}
      {engines.map((e) => (
        <div
          key={e.provider + e.model}
          className="border-b border-hairline py-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-serif text-3xl">
              <BrandIcon engine={e.provider} size={23} />
              {labels[e.provider] ?? e.provider}
            </span>
            <span className={caption + " flex items-center gap-2"}>
              {!finished && (
                <Indicator state={e.count === e.total ? "done" : "active"} />
              )}
              {e.count - e.failed} / {e.total} saved
              {(finished ? e.total - e.count + e.failed : e.failed) > 0 && (
                <strong className="text-crimson">
                  {" "}
                  · {finished ? e.total - e.count + e.failed : e.failed} failed
                </strong>
              )}
            </span>
          </div>
          <p className="font-mono text-xs text-ash mt-1 break-all">
            {e.provider === "serper" ? "Organic search baseline" : e.model}
          </p>
          {!!e.failed && <p className="mt-2 text-sm text-crimson">{e.error}</p>}
        </div>
      ))}
      {!finished &&
        engines.some((e) => e.provider === "gemini" && e.count < e.total) && (
          <p className="text-sm mt-6 text-ash">
            Gemini requests start at least 15 seconds apart to limit free-tier
            usage.
          </p>
        )}
      {!finished &&
        engines.some(
          (e) =>
            ["chatgpt", "perplexity", "ai-overviews"].includes(e.provider) &&
            e.count < e.total,
        ) && (
          <p className="text-sm mt-3 text-ash">
            Bright Data web scrapes (ChatGPT, Perplexity, AI Overviews)
            typically take 1–3 minutes per response.
          </p>
        )}
      {finished &&
        results &&
        [results.ai, results.search].map(
          (group, i) =>
            group && (
              <div className="mt-8" key={i}>
                <p className={caption}>
                  {i ? "Google result title mentions" : "AI answer mentions"}
                </p>
                <p className="text-3xl font-serif mt-2">
                  {group.overall.successful
                    ? group.overall.target.mentions +
                      " of " +
                      group.overall.successful +
                      " · " +
                      group.overall.target.mentionRate?.toFixed(1) +
                      "%"
                    : "No successful responses"}
                </p>
              </div>
            ),
        )}
      {error && (
        <p role="alert" className="mt-6">
          {error}
        </p>
      )}
      {finished && status !== "failed" && (
        <Link
          className="btn-chalk block text-center py-4 mt-8 font-mono uppercase text-xs tracking-widest"
          href={"/audit/" + id + "/results"}
          prefetch={false}
        >
          View dossier →
        </Link>
      )}
      {finished && status !== "completed" && (
        <button
          className="btn-chalk px-6 py-4 mt-8 font-mono uppercase text-xs"
          onClick={() => requestRetry(start)}
        >
          Retry missing answers →
        </button>
      )}
      {finished && (
        <Link className="block mt-8 text-ash underline text-sm" href="/audit">
          Start a new audit
        </Link>
      )}
    </main>
  );
}
