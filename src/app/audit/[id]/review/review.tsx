"use client";
import { BrandIcon } from "@/components/brand-icon";
import { useEffect, useRef, useState } from "react";
import type { ReviewDraft, EngineOption } from "@/lib/visibility/types";
import { scope, issue } from "@/lib/visibility/review/rules";
import { domain } from "@/lib/visibility/discovery/domains";
import { save, regenerate } from "./actions";

type Props = {
  id: string;
  draft: ReviewDraft;
  options: EngineOption[];
  version: string;
  confirmed: boolean;
};
export default function Review(props: Props) {
  const { id, options } = props;
  const [d, setDraft] = useState(props.draft);
  const [saved, setSaved] = useState(props.draft);
  const version = useRef(props.version);
  const [confirmed, setConfirmed] = useState(props.confirmed);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [editing, edit] = useState("");
  const [editorError, setEditorError] = useState("");
  const dirty = saved !== d;
  const problem = issue(d, options);
  const changed =
    JSON.stringify(d.generatedUses) !== JSON.stringify(d.useCases);
  const { total, duration } = scope(
    d.prompts.length,
    d.providers.length,
    d.trialsPerQuestion,
    d.providers.includes("gemini"),
  );

  function update(patch: Partial<ReviewDraft>) {
    const next = { ...d, ...patch };
    const reason = issue(next, options);
    if (reason) {
      setEditorError(reason);
      return;
    }
    setDraft(next);
    setError("");
    setConfirmed(false);
    open("");
  }
  function open(key: string) {
    edit(key);
    setEditorError("");
  }
  async function persist(final: boolean) {
    setBusy(final ? "Confirming…" : "Saving…");
    try {
      const result = await save(id, version.current, d, final);
      if (!result.version) {
        setError(result.error ?? "Save failed.");
        return;
      }
      version.current = result.version;
      setSaved(d);
      setConfirmed(final);
      if (final) window.location.assign("/audit/" + id + "/run");
      setError("");
    } catch {
      setError("Connection lost. Retry saving.");
    } finally {
      setBusy("");
    }
  }
  useEffect(() => {
    if (!dirty || busy || problem || error) return;
    const timer = setTimeout(() => void persist(false), 550);
    return () => clearTimeout(timer);
  });
  useEffect(() => {
    if (!dirty && !editing) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, editing]);

  async function refresh() {
    if (
      d.manual &&
      !window.confirm(
        "Replace your manually edited questions? This will overwrite the whole question list.",
      )
    )
      return;
    setBusy("Regenerating…");
    try {
      const result = await regenerate(id, d);
      if (!result.prompts) {
        setError(result.error ?? "Regeneration failed.");
        return;
      }
      update({
        prompts: result.prompts,
        manual: false,
        generatedUses: d.useCases,
        warnings: d.warnings.filter((w) => !w.startsWith("Generated ")),
      });
    } catch {
      setError("Regeneration failed. Your questions are unchanged.");
    } finally {
      setBusy("");
    }
  }
  function questionForm(index: number) {
    const current = d.prompts[index];
    return (
      <form
        className="w-full space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          const question = String(
            new FormData(e.currentTarget).get("question"),
          ).trim();
          const prompts = [...d.prompts];
          prompts[index] = {
            ...current,
            id: current?.id ?? crypto.randomUUID(),
            question,
          };
          update({ prompts, manual: true });
        }}
      >
        <textarea
          required
          autoFocus
          name="question"
          aria-label="Buyer question"
          rows={4}
          defaultValue={current?.question}
        />
        {controls}
      </form>
    );
  }
  const controls = (
    <div className="flex flex-wrap items-center gap-4">
      <button className="btn-chalk px-4 py-2 font-mono text-xs">Save</button>
      <button type="button" className="action" onClick={() => open("")}>
        Cancel
      </button>
      {editorError && (
        <p role="alert" className="text-xs text-ash">
          {editorError}
        </p>
      )}
    </div>
  );
  const locked = busy === "Regenerating…" || busy === "Confirming…";
  return (
    <div className="grid items-start gap-8 lg:gap-16 lg:grid-cols-[minmax(0,1fr)_340px]">
      <fieldset disabled={locked} className="min-w-0">
        {d.warnings.map((w) => (
          <p className="text-xs text-ash mt-4" key={w}>
            {w}
          </p>
        ))}
        <section className="section">
          <div className="row">
            <h2>Product information</h2>
            <button
              disabled={!!editing}
              className="action"
              onClick={() => open("product")}
            >
              Edit
            </button>
          </div>
          {editing === "product" ? (
            <form
              className="grid gap-3 mt-4"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                update({
                  name: String(f.get("name")).trim(),
                  category: String(f.get("category")).trim(),
                });
              }}
            >
              <label>
                Brand name
                <input required name="name" defaultValue={d.name} autoFocus />
              </label>
              <label>
                Category
                <input required name="category" defaultValue={d.category} />
              </label>
              {controls}
            </form>
          ) : (
            <>
              <p className="font-serif text-4xl mt-3 break-words">
                <BrandIcon domain={d.domain} size={32} />
                {d.name}
              </p>
              <p className="text-ash mt-1 text-sm break-words">{d.category}</p>
            </>
          )}
          <h2 className="mt-7 mb-3">Use cases</h2>
          <div className="flex flex-wrap gap-2">
            {d.useCases.map((use, i) => (
              <div
                className="inline-flex items-center gap-2 border border-hairline bg-surface px-3 py-2 text-[13px] max-w-full"
                key={i}
              >
                <button
                  disabled={!!editing}
                  className="text-left break-words min-w-0"
                  title="Edit use case"
                  onClick={() => open("use" + i)}
                >
                  {use}
                </button>
                <button
                  disabled={!!editing || d.useCases.length === 1}
                  aria-label={"Remove " + use}
                  className="text-ash hover:text-chalk"
                  onClick={() =>
                    update({ useCases: d.useCases.filter((_, j) => i !== j) })
                  }
                >
                  ×
                </button>
              </div>
            ))}
            <button
              disabled={!!editing}
              className="add"
              onClick={() => open("use" + d.useCases.length)}
            >
              + Add
            </button>
          </div>
          {editing.startsWith("use") && (
            <form
              className="mt-3 space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                const useCases = [...d.useCases];
                useCases[Number(editing.slice(3))] = String(
                  new FormData(e.currentTarget).get("use"),
                ).trim();
                update({ useCases });
              }}
            >
              <input
                name="use"
                required
                autoFocus
                aria-label="Use case"
                placeholder="Use case"
                defaultValue={d.useCases[Number(editing.slice(3))]}
              />
              {controls}
            </form>
          )}
        </section>
        <section className="section">
          <h2>Competitors</h2>
          <p className="text-ash text-sm mt-1">Tracked for mention share</p>
          <div className="grid sm:grid-cols-2 gap-x-8 gap-y-3 my-5">
            {d.competitors.map((c, i) => (
              <div key={i} className="row min-w-0">
                <label
                  className="flex items-center gap-3 text-sm min-w-0 cursor-pointer"
                  title={c.directEvidence ?? c.domain}
                >
                  <input
                    type="checkbox"
                    disabled={!!editing}
                    checked={c.selected}
                    onChange={() =>
                      update({
                        competitors: d.competitors.map((v, j) =>
                          i === j ? { ...v, selected: !v.selected } : v,
                        ),
                      })
                    }
                  />
                  <BrandIcon domain={c.domain} />
                  <span className="break-words min-w-0">{c.name}</span>
                </label>
                <button
                  disabled={!!editing}
                  className="action"
                  aria-label={"Remove " + c.name}
                  onClick={() =>
                    update({
                      competitors: d.competitors.filter((_, j) => i !== j),
                    })
                  }
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          {editing === "competitor" ? (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                try {
                  const site = domain(String(f.get("domain")));
                  update({
                    competitors: [
                      ...d.competitors,
                      {
                        name: String(f.get("name")).trim(),
                        domain: site,
                        frequency: 0,
                        selected: true,
                      },
                    ],
                  });
                } catch {
                  setEditorError("Enter a valid competitor website.");
                }
              }}
            >
              <input
                name="name"
                aria-label="Competitor name"
                placeholder="Product name"
                required
                autoFocus
              />
              <input
                name="domain"
                aria-label="Competitor website"
                placeholder="example.com"
                required
              />
              {controls}
            </form>
          ) : (
            <button
              disabled={!!editing}
              className="add"
              onClick={() => open("competitor")}
            >
              + Add competitor
            </button>
          )}
        </section>
        <section className="pt-7">
          <div className="row mb-3">
            <h2>Buyer questions</h2>
            <span className="caption text-ash">
              {d.prompts.length} / 20 max
            </span>
          </div>
          <ol>
            {d.prompts.map((p, i) => (
              <li
                key={p.id}
                className="flex gap-4 border-b border-hairline py-5 items-start"
              >
                <span className="text-ash font-mono text-xs pt-1">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {editing === p.id ? (
                  questionForm(i)
                ) : (
                  <div className="flex-1 min-w-0 sm:flex gap-4 items-start">
                    <p className="question text-[15px] leading-relaxed flex-1">
                      {p.question}
                    </p>
                    <div className="flex gap-4">
                      <button
                        className="action"
                        disabled={!!editing}
                        onClick={() => open(p.id)}
                      >
                        Edit
                      </button>
                      <button
                        className="action"
                        aria-label={"Remove question " + (i + 1)}
                        disabled={!!editing || d.prompts.length === 1}
                        onClick={() =>
                          update({
                            manual: true,
                            prompts: d.prompts.filter((_, j) => i !== j),
                          })
                        }
                      >
                        ×
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ol>
          {editing === "new" && (
            <div className="mt-4">{questionForm(d.prompts.length)}</div>
          )}
          <div className="flex flex-wrap gap-4 justify-between mt-6">
            <button
              disabled={!!editing || d.prompts.length >= 20}
              className="add"
              onClick={() => open("new")}
            >
              + Add question
            </button>
            <button
              className={
                "border px-3 py-2 font-mono text-xs " +
                (changed
                  ? "text-acid border-acid"
                  : "border-hairline hover:border-chalk")
              }
              disabled={
                !!editing ||
                !!busy ||
                !options.some((o) => o.provider === "gemini" && o.available)
              }
              onClick={refresh}
            >
              {busy === "Regenerating…" ? busy : "Regenerate questions"}
            </button>
          </div>
          {changed && (
            <p className="text-acid text-xs mt-3">
              Use cases changed. Regenerate to reflect the new list.
            </p>
          )}
        </section>
      </fieldset>
      <aside className="lg:sticky lg:top-6 mt-2 lg:mt-7 bg-surface border border-hairline p-6">
        <div className="row border-b border-hairline pb-5">
          <h2>Audit summary</h2>
          <span role="status" className="text-ash text-xs">
            {busy || (error ? "" : dirty ? "Unsaved" : "Saved")}
          </span>
        </div>
        <fieldset disabled={locked || !!editing} className="mt-5">
          <legend className="text-ash mb-3">AI engines (min 1)</legend>
          {options.map((o) => (
            <label
              key={o.provider}
              className={
                "row text-sm py-2 " +
                (!o.available ? "text-ash" : "cursor-pointer")
              }
            >
              <span className="flex gap-3 items-center">
                <input
                  type="checkbox"
                  checked={d.providers.includes(o.provider)}
                  disabled={
                    !o.available ||
                    (d.providers.length === 1 &&
                      d.providers.includes(o.provider))
                  }
                  onChange={(e) =>
                    update({
                      providers: e.target.checked
                        ? [...d.providers, o.provider]
                        : d.providers.filter((p) => p !== o.provider),
                    })
                  }
                />
                <BrandIcon engine={o.provider} />
                {o.label}
              </span>
              {!o.available && <span className="text-xs">Not configured</span>}
            </label>
          ))}
        </fieldset>
        <fieldset className="mt-6" disabled={locked || !!editing}>
          <legend className="text-ash mb-3">
            Sampling (runs per question)
          </legend>
          <div className="grid grid-cols-3 text-center">
            {([1, 2, 3] as const).map((n, i) => (
              <label key={n} className="cursor-pointer">
                <input
                  className="sr-only peer"
                  type="radio"
                  name="runs"
                  checked={d.trialsPerQuestion === n}
                  onChange={() => update({ trialsPerQuestion: n })}
                />
                <span className="block border border-hairline font-mono py-2 peer-checked:bg-chalk peer-checked:text-obsidian peer-focus-visible:outline">
                  {n}
                </span>
                <span className="block text-xs text-ash mt-2 peer-checked:text-chalk">
                  {["Quick", "Balanced", "Variance"][i]}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="border-y border-hairline my-6 py-4 text-sm leading-6 text-ash">
          <p>
            {d.prompts.length} question{d.prompts.length !== 1 ? "s" : ""}
          </p>
          <p>
            {d.providers.length} witness{d.providers.length !== 1 ? "es" : ""}
          </p>
          <p>
            {d.trialsPerQuestion} run{d.trialsPerQuestion !== 1 ? "s" : ""} each
          </p>
        </div>
        <div className="row caption">
          <span>{total} total queries</span>
          <span className="text-ash">~{duration}</span>
        </div>
        <button
          disabled={!!problem || !!busy || !!editing}
          className="btn-chalk mt-5 w-full py-4 font-mono uppercase text-xs tracking-widest"
          onClick={() => persist(true)}
        >
          {confirmed ? "Start confirmed audit →" : "Run audit →"}
        </button>
        {(error || problem) && (
          <p role="alert" className="text-sm text-crimson mt-3">
            {error || problem}{" "}
            {dirty && (
              <button className="underline" onClick={() => persist(false)}>
                Retry save
              </button>
            )}
          </p>
        )}
        {!error && !problem && editing && (
          <p className="text-xs text-amber mt-3">
            Save or cancel your open edit to run.
          </p>
        )}
        <p className="mt-3 text-xs text-ash leading-relaxed">
          {confirmed
            ? "Start the saved setup or edit your selections."
            : "Starts the selected engines. Google Search is scored separately."}
        </p>
      </aside>
    </div>
  );
}
