"use client";
import { DiscoveryWait } from "./waiting";
import { BrandIcon } from "@/components/brand-icon";
import { useEffect, useState, type FormEvent } from "react";
import { useTheme } from "next-themes";
import { websiteUrl } from "@/lib/visibility/discovery/domains";
import type {
  DiscoveryInput,
  DiscoveryResult,
  Trials,
} from "@/lib/visibility/types";

import { useRouter } from "next/navigation";
import { scope } from "@/lib/visibility/review/rules";
const presets = [5, 10, 20] as const;
const label = "block font-mono text-[11px] uppercase tracking-[.14em] mb-2";
const cell =
  "flex items-center justify-center border-l border-hairline h-11 peer-checked:bg-chalk peer-checked:text-obsidian peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-chalk hover:bg-surface";

export function FilmSwitch() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <button
      type="button"
      aria-label="Toggle Archival Print light mode"
      onClick={() => setTheme(resolvedTheme === "light" ? "dark" : "light")}
      className="font-mono text-xs sm:text-[13px] tracking-[.12em] text-ash py-3"
    >
      <span className="dark:text-chalk">
        <span className="hidden dark:inline">[</span>35MM
        <span className="hidden dark:inline">]</span>
      </span>{" "}
      /{" "}
      <span className="text-chalk dark:text-ash">
        <span className="dark:hidden">[</span>PRINT
        <span className="dark:hidden">]</span>
      </span>
    </button>
  );
}

export function CaseFile({ witnesses }: { witnesses: string[] }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [count, setCount] = useState<(typeof presets)[number]>(10);
  const [trials, setTrials] = useState<Trials>(1);
  const [error, setError] = useState(false);
  const [draft, setDraft] = useState<DiscoveryResult>();

  const [site, setSite] = useState("");
  const [stage, setStage] = useState("");
  const [failure, setFailure] = useState("");
  async function start(input: DiscoveryInput) {
    setFailure("");
    setSite(new URL(input.url).hostname);
    setStage("Opening case file");
    try {
      const response = await fetch("/api/discovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!response.ok || !response.body)
        throw Error(
          response.status === 429
            ? "Another discovery is running. Please wait."
            : "Discovery unavailable. Check the local server.",
        );
      const reader = response.body
        .pipeThrough(new TextDecoderStream())
        .getReader();
      let pending = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) throw Error("Discovery interrupted. Please try again.");
        pending += value;
        const lines = pending.split("\n");
        pending = lines.pop()!;
        for (const line of lines) {
          const event = JSON.parse(line);
          if (event.error) throw Error(event.error);
          if (event.stage) setStage(event.stage);
          if (event.draft) {
            if (event.runId) {
              setStage("Opening review");
              router.push("/audit/" + event.runId + "/review");
              return;
            }
            setStage("");
            setDraft(event.draft);
            return;
          }
        }
      }
    } catch (e) {
      setFailure(e instanceof Error ? e.message : "Discovery failed.");
      setStage("");
    }
  }
  const { total, duration } = scope(
    count,
    witnesses.length,
    trials,
    witnesses.includes("Gemini"),
  );
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem(
      "url",
    ) as HTMLInputElement;
    try {
      const url = websiteUrl(input.value);
      void start({
        url: url.origin,
        questionCount: count,
        trialsPerQuestion: trials,
      });
    } catch {
      setError(true);
      input.focus();
    }
  }
  if (stage) return <DiscoveryWait stage={stage} domain={site} />;
  if (draft)
    return (
      <section className="register mt-8 w-full max-w-xl border-t border-hairline pt-6 text-sm leading-relaxed">
        <p className={label}>Unsaved preview · Neon connection required</p>
        <h2 className="font-serif text-4xl">
          <BrandIcon domain={draft.domain} size={28} />
          {draft.name}
        </h2>
        <p>{draft.category}</p>
        <p className="mt-4 text-ash">{draft.useCases.join(" · ")}</p>
        <h3 className={label + " mt-6"}>Competitor candidates</h3>
        <p>
          {draft.competitors.length
            ? draft.competitors.map((c) => (
                <span className="mr-3" key={c.repository ?? c.domain}>
                  <BrandIcon domain={c.domain} />
                  {c.repository ?? c.domain}
                </span>
              ))
            : "No candidates found."}
        </p>
        <h3 className={label + " mt-6"}>Buyer questions</h3>
        <ol className="list-decimal pl-5 space-y-2">
          {draft.prompts.map((p) => (
            <li key={p.id}>{p.question}</li>
          ))}
        </ol>
        {draft.warnings.map((w) => (
          <p key={w} className="text-ash mt-2">
            {w}
          </p>
        ))}
        <button
          className="btn-chalk w-full mt-6 p-3 font-mono uppercase"
          onClick={() => setDraft(undefined)}
        >
          New case
        </button>
      </section>
    );
  return (
    <form
      onSubmit={submit}
      onChange={() => setFailure("")}
      className="mt-7 w-full max-w-[460px]"
    >
      <fieldset>
        <label htmlFor="product-url" className={label}>
          Product URL
        </label>
        <input
          id="product-url"
          defaultValue={site}
          name="url"
          type="text"
          inputMode="url"
          required
          autoComplete="url"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="https://supabase.com"
          aria-invalid={error}
          aria-describedby={error ? "url-error" : undefined}
          onChange={() => setError(false)}
          className="w-full border border-hairline bg-surface px-4 h-12 font-mono text-base sm:text-sm placeholder:text-ash rounded-none"
        />
        {error && (
          <p id="url-error" role="alert" className="mt-2 text-sm">
            Enter a public product URL, such as supabase.com.
          </p>
        )}
        <fieldset className="mt-6">
          <legend className={label}>Buyer questions</legend>
          <div className="grid grid-cols-3 text-center">
            {presets.map((n, i) => (
              <label key={n} className="cursor-pointer">
                <input
                  type="radio"
                  className="peer sr-only"
                  name="questions"
                  value={n}
                  checked={count === n}
                  onChange={() => setCount(n)}
                />
                <span
                  className={
                    cell +
                    " border-y font-mono text-base " +
                    (i === 2 ? "border-r" : "")
                  }
                >
                  {n}
                </span>
                <span className="block text-xs text-ash mt-2 peer-checked:text-chalk">
                  {["Quick check", "Balanced", "Deep audit"][i]}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <details className="group my-3">
          <summary className="cursor-pointer list-none py-3 text-xs text-ash hover:text-chalk [&::-webkit-details-marker]:hidden">
            <span
              aria-hidden="true"
              className="font-mono text-chalk mr-2 group-open:hidden"
            >
              +
            </span>
            <span
              aria-hidden="true"
              className="font-mono text-chalk mr-2 hidden group-open:inline"
            >
              −
            </span>
            Sampling options ({trials} {trials === 1 ? "trial" : "trials"} per
            witness)
          </summary>
          <fieldset className="pb-3">
            <legend className={label}>Trials per question per witness</legend>
            <div className="grid grid-cols-3 border-y border-r border-hairline">
              {([1, 2, 3] as const).map((n) => (
                <label key={n} className="cursor-pointer">
                  <input
                    type="radio"
                    name="trials"
                    value={n}
                    className="peer sr-only"
                    checked={trials === n}
                    onChange={() => setTrials(n)}
                  />
                  <span className={cell + " font-mono"}>{n}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </details>
        <div className="border-t border-hairline pt-4 font-mono text-[11px] sm:text-xs leading-5">
          <p>
            <span className="text-ash uppercase">
              {witnesses.length} witnesses:{" "}
            </span>
            {witnesses.map((w) => (
              <span className="inline-block mr-3" key={w}>
                <BrandIcon engine={w} size={14} />
                {w}
              </span>
            ))}
          </p>
          <p aria-live="polite" className="mt-1">
            <span className="text-ash uppercase">Est. scope: </span>
            {total} testimonies · ~{duration}
          </p>
        </div>
        <button
          type="submit"
          disabled={!ready}
          className="btn-chalk w-full py-4 mt-5 font-mono uppercase text-xs tracking-[.14em]"
        >
          Begin discovery →
        </button>
      </fieldset>
      <div
        role="status"
        className="text-center text-xs text-ash mt-4 leading-relaxed text-balance"
      >
        {failure ||
          "You’ll review questions and competitors before the selected engines are queried."}
      </div>
    </form>
  );
}
