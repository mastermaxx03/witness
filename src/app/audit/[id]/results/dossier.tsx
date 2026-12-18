"use client";
import { Plus, Minus } from "lucide-react";
import { BrandIcon } from "@/components/brand-icon";
import { recommendationIndex } from "@/lib/visibility/recommendations";
import { flushSync } from "react-dom";
import { useMemo, useState, useEffect } from "react";
import { BarChart, Bar, ResponsiveContainer, XAxis, YAxis } from "recharts";
import {
  cell,
  disputed,
  engineId,
  organic,
  isAnswer,
} from "@/lib/visibility/dossier";
import { score } from "@/lib/visibility/scorer";
import type { RunConfig, TrialResult, Engine } from "@/lib/visibility/types";
import Exports from "./exports";
import { geo, displayGeo, nextSteps } from "@/lib/visibility/geo";
import Evidence from "./evidence";

const sections = [
  "Overview",
  "Competitors",
  "Questions",
  "Search",
  "Omissions",
  "Next Steps",
];
const tabId = (name: string) => name.replace(" ", "-");
const pct = (v: number | null) => (v === null ? "—" : +v.toFixed(1) + "%");
const number = (n: number) => String(n + 1).padStart(2, "0");
function Stat({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div>
      <p className="cap">{label}</p>
      <div className="font-serif text-5xl sm:text-7xl my-2">{value}</div>
      <p className="text-xs text-ash">{note}</p>
    </div>
  );
}
export default function Dossier({
  config,
  rows,
  completed,
}: {
  completed?: number;
  config: RunConfig;
  rows: TrialResult[];
}) {
  const {
    prompts,
    engines,
    brand,
    competitors,
    trialsPerQuestion: trials = 1,
  } = config;
  const ai = engines.filter((e) => e.provider !== "serper");
  const label = (e: Engine) =>
    engines.filter((x) => x.provider === e.provider).length > 1
      ? e.model
      : (
          {
            gemini: "Gemini",
            groq: "Groq",
            openai: "OpenAI",
            chatgpt: "ChatGPT",
            perplexity: "Perplexity",
            "ai-overviews": "AI Overviews",
            serper: "Google",
          } as Record<string, string>
        )[e.provider] || e.model;
  const [printing, setPrinting] = useState(false);
  const [selection, select] = useState("");
  const [active, setActive] = useState(sections[0]);
  const [questionFilter, choose] = useState("All");
  const [tracking, track] = useState(brand);
  const [drawer, open] = useState<{
    index: number;
    engine: Engine;
    trial?: number;
  } | null>(null);
  const selected = printing ? "" : selection;
  const filter = printing ? "All" : questionFilter;
  const tracked = printing ? brand : tracking;
  function activate(name: string) {
    const id = tabId(name);
    if (location.hash !== "#" + id) history.pushState(null, "", "#" + id);
    setActive(name);
    const tab = document.getElementById("tab-" + id);
    tab?.focus({ preventScroll: true });
    tab?.scrollIntoView({ block: "nearest", inline: "nearest" });
    const anchor = document.getElementById("dossier-tabs");
    if (anchor && anchor.getBoundingClientRect().top < 0)
      anchor.scrollIntoView({ block: "start" });
  }
  function panel(id: string) {
    return {
      role: "tabpanel",
      id,
      tabIndex: 0,
      "aria-labelledby": "tab-" + id,
      "data-active": tabId(active) === id,
    };
  }
  useEffect(() => {
    function sync() {
      const next =
        sections.find((s) => "#" + tabId(s) === window.location.hash) ??
        sections[0];
      setActive(next);
      document
        .getElementById("tab-" + tabId(next))
        ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    function before() {
      flushSync(() => setPrinting(true));
    }
    function after() {
      setPrinting(false);
    }
    sync();
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);
  const current = ai.find((e) => engineId(e) === selected);
  const answers = rows.filter((r) =>
    current ? engineId(r) === selected : r.provider !== "serper",
  );
  const headline = geo(config, rows);
  const steps = nextSteps(config, rows, headline.answers);
  const metrics = score(config, answers).overall;
  const target = metrics.target;
  const detected = useMemo(
    () => recommendationIndex(config, rows),
    [config, rows],
  );
  const extra = detected.products;
  function questionCell(subset: TrialResult[], product: typeof brand) {
    if (!extra.includes(product)) return cell(subset, product);
    return {
      count: subset.filter(isAnswer).length,
      hits: detected.count(subset, product),
      rank: null,
    };
  }
  const trackedChart = [target, ...metrics.competitors];
  const additional = extra
    .map((product) => {
      const mentions = detected.count(answers, product);
      return {
        brand: product,
        mentions,
        mentionRate: (100 * mentions) / metrics.successful,
      };
    })
    .filter((c) => c.mentions);
  const chart = [...trackedChart, ...additional].sort(
    (a, b) => b.mentions - a.mentions,
  );
  const search = organic(rows, brand);
  const rate = (n: number) =>
    pct(search.total ? (100 * n) / search.total : null);
  const questions = prompts.map((p, index) => {
    const subset = answers.filter((r) => r.promptId === p.id);
    const cells = engines.map((e) =>
      questionCell(
        rows.filter((r) => r.promptId === p.id && engineId(r) === engineId(e)),
        tracked,
      ),
    );
    const result = questionCell(subset, ai.length ? tracked : brand);
    return {
      p,
      index,
      cells,
      subset,
      result: ai.length ? result : cells[0],
      split: disputed(cells.filter((_, i) => engines[i].provider !== "serper")),
    };
  });
  const missing = questions.filter(
    (q) => q.subset.some(isAnswer) && !cell(q.subset, brand).hits,
  );
  const filters = [
    "All",
    "Mentioned",
    "Omitted",
    ...(ai.length > 1 ? ["Disputed"] : []),
  ];
  function matches(q: (typeof questions)[number], f: string) {
    return (
      f === "All" ||
      (f === "Disputed"
        ? q.split
        : f === "Mentioned"
          ? q.result.hits > 0
          : q.result.count > 0 && !q.result.hits)
    );
  }
  const switcher = ai.length > 0 && (
    <div className="segments">
      {ai.length > 1 && (
        <button aria-pressed={!selected} onClick={() => select("")}>
          All AI
        </button>
      )}
      {ai.map((e) => (
        <button
          key={engineId(e)}
          aria-pressed={ai.length === 1 || selected === engineId(e)}
          onClick={() => select(engineId(e))}
        >
          <BrandIcon engine={e.provider} size={14} />
          {label(e)}
        </button>
      ))}
    </div>
  );
  return (
    <>
      <div className="flex justify-between items-center mb-4">
        <span className="cap">Report sections</span>
        <Exports config={config} rows={rows} completed={completed} />
      </div>
      <div id="dossier-tabs" />
      <nav
        role="tablist"
        aria-label="Report sections"
        className="sticky top-0 z-20 bg-obsidian border-y border-hairline flex justify-between overflow-x-auto gap-5 cap"
      >
        {sections.map((s, i) => (
          <button
            type="button"
            key={s}
            id={"tab-" + tabId(s)}
            role="tab"
            aria-selected={active === s}
            aria-controls={tabId(s)}
            tabIndex={active === s ? 0 : -1}
            onClick={() => activate(s)}
            onKeyDown={(e) => {
              const n = sections.length;
              const next = (
                {
                  ArrowLeft: (i + n - 1) % n,
                  ArrowRight: (i + 1) % n,
                  Home: 0,
                  End: n - 1,
                } as Record<string, number>
              )[e.key];
              if (next !== undefined) {
                e.preventDefault();
                activate(sections[next]);
              }
            }}
          >
            {s}
          </button>
        ))}
      </nav>
      <section {...panel("Overview")}>
        <div className="line border-b border-hairline pb-7">
          <div>
            <p className="cap">GEO score · All AI</p>
            <p className="font-serif text-7xl">
              {displayGeo(headline.value)}
              {headline.value !== null && (
                <span className="text-3xl text-ash"> / 100</span>
              )}
            </p>
            <p className="text-sm text-ash mt-2">
              {headline.answers.length
                ? headline.answers.length +
                  " successful answers to unbranded questions"
                : "No eligible AI answers"}
            </p>
            <details className="group mt-2 max-w-xl">
              <summary className="flex w-fit cursor-pointer list-none items-center gap-2 py-1 font-mono text-xs text-ash hover:text-chalk [&::-webkit-details-marker]:hidden">
                <Plus size={13} aria-hidden className="group-open:hidden" />
                <Minus
                  size={13}
                  aria-hidden
                  className="hidden group-open:block"
                />
                How it’s scored
              </summary>
              <div className="mt-3 border-l border-hairline pl-4 text-sm leading-relaxed text-ash">
                <p>
                  Each AI answer earns up to 100 points. If it omits{" "}
                  {brand.name}, it scores 0, even if it links to your site.
                </p>
                <dl className="my-4 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
                  {[
                    ["Brand mentioned", "55"],
                    ["Ranked #1", "+30"],
                    ["Ranked #2–3", "+20"],
                    ["Ranked #4–5", "+10"],
                    ["Your domain or a subdomain cited", "+15"],
                  ].map(([rule, points]) => (
                    <div className="contents" key={rule}>
                      <dt>{rule}</dt>
                      <dd className="text-right font-mono text-chalk">
                        {points}
                      </dd>
                    </div>
                  ))}
                </dl>
                <p>
                  Only one rank bonus applies. We average successful AI answers
                  across all engines and trials, including zeros. We exclude
                  Google Search and questions that name or link to your brand or
                  a tracked competitor.
                </p>
                {headline.value !== null && (
                  <p className="mt-3 font-mono text-xs text-chalk">
                    {headline.answers.reduce((sum, a) => sum + a.points, 0)}{" "}
                    points
                    {" ÷ "}
                    {headline.answers.length} answers ={" "}
                    {displayGeo(headline.value)} / 100
                  </p>
                )}
              </div>
            </details>
          </div>
        </div>
        <div className="line">
          <h2>AI visibility</h2>
          {switcher}
        </div>
        {ai.length ? (
          <>
            <div
              className="stats"
              style={{
                gridTemplateColumns:
                  "repeat(" + (trials > 1 ? 4 : 3) + ",minmax(0,1fr))",
              }}
            >
              <Stat
                label="Mention rate"
                value={pct(target.mentionRate)}
                note={
                  target.mentions + " of " + metrics.successful + " answers"
                }
              />
              <Stat
                label="Avg. rank"
                value={
                  target.averageRank ? "#" + target.averageRank.toFixed(1) : "—"
                }
                note={target.rankedAnswers + " ranked"}
              />
              <Stat
                label="Mention share"
                value={pct(target.share)}
                note={
                  target.mentions +
                  " of " +
                  trackedChart.reduce((n, c) => n + c.mentions, 0) +
                  " mentions"
                }
              />
              {trials > 1 && (
                <Stat
                  label="Consistency"
                  value={pct(
                    metrics.inconsistentRate === null
                      ? null
                      : 100 - metrics.inconsistentRate,
                  )}
                  note={metrics.repeatedGroups + " repeated groups"}
                />
              )}
            </div>
            <p className="font-serif text-3xl sm:text-4xl max-w-3xl mt-8">
              {metrics.successful
                ? brand.name +
                  " appeared in " +
                  target.mentions +
                  " of " +
                  metrics.successful +
                  " AI answers."
                : "No successful AI answers."}{" "}
              {chart[0].mentions > target.mentions && (
                <em>
                  {chart[0].brand.name} appeared in {chart[0].mentions}.
                </em>
              )}
            </p>
            {!!missing.length && (
              <a
                className="cap inline-block mt-5"
                href="#Omissions"
                onClick={(e) => {
                  e.preventDefault();
                  activate("Omissions");
                }}
              >
                Explore omissions ({missing.length}) →
              </a>
            )}
          </>
        ) : (
          <p>
            Google Search only.{" "}
            <a
              href="#Search"
              onClick={(e) => {
                e.preventDefault();
                activate("Search");
              }}
            >
              See organic results →
            </a>
          </p>
        )}
      </section>
      <section {...panel("Competitors")}>
        <div className="line">
          <h2>Competitor visibility</h2>
          <span className="cap">
            {current ? label(current) : "All AI"} / Mention rate
          </span>
        </div>
        {additional.length > 0 && (
          <p className="text-sm text-ash mb-4">
            Untracked rows count answers that recommend each product. They don’t
            affect your scores.
          </p>
        )}
        {metrics.successful
          ? chart.map((c) => (
              <a
                key={c.brand.name}
                className="bar"
                href="#Questions"
                onClick={(e) => {
                  e.preventDefault();
                  activate("Questions");
                  track(c.brand);
                  choose("Mentioned");
                }}
              >
                <span>
                  {c === target && <span className="text-acid">▸ </span>}
                  <BrandIcon name={c.brand.name} domain={c.brand.domain} />
                  {c.brand.name}
                  {extra.includes(c.brand) && (
                    <small className="block text-ash uppercase font-mono text-[10px] tracking-widest">
                      Untracked
                    </small>
                  )}
                </span>
                <div aria-hidden className="min-w-0 bg-hairline h-2">
                  {printing ? (
                    <div
                      className="h-full bg-chalk"
                      style={{ width: c.mentionRate + "%" }}
                    />
                  ) : (
                    <ResponsiveContainer width="100%" height={8}>
                      <BarChart
                        layout="vertical"
                        data={[{ rate: c.mentionRate }]}
                        margin={{ top: 0, left: 0, right: 0, bottom: 0 }}
                        accessibilityLayer={false}
                      >
                        <XAxis hide type="number" domain={[0, 100]} />
                        <YAxis hide type="category" />
                        <Bar
                          dataKey="rate"
                          barSize={8}
                          fill="rgb(var(--w-chalk))"
                          isAnimationActive={false}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
                <span className="font-mono text-sm text-right">
                  {pct(c.mentionRate)}
                </span>
                <span className="cap text-right">
                  {c.mentions}/{metrics.successful}
                </span>
              </a>
            ))
          : "No AI answers to compare."}
      </section>
      <section {...panel("Questions")}>
        <div className="line">
          <h2>Where do you appear?</h2>
          {switcher}
        </div>
        {tracked !== brand && (
          <button
            className="cap mb-4"
            onClick={() => {
              track(brand);
              choose("All");
            }}
          >
            Tracking {tracked.name} ×
          </button>
        )}
        <div className="segments mb-6">
          {filters.map((f) => (
            <button
              key={f}
              aria-pressed={f === filter}
              onClick={() => choose(f)}
            >
              {f} {questions.filter((q) => matches(q, f)).length}
            </button>
          ))}
        </div>
        {questions
          .filter((q) => matches(q, filter))
          .map(({ p, index, cells }) => (
            <div className="question" key={p.id}>
              <span className="cap">{number(index)}</span>
              <button
                className="text-left flex-1"
                onClick={() => open({ index, engine: current || engines[0] })}
              >
                {p.question}
              </button>
              <div className="flex flex-wrap gap-4">
                {cells.map((c, i) => (
                  <button
                    key={i}
                    className="cap text-left min-w-20"
                    onClick={() => open({ index, engine: engines[i] })}
                  >
                    <BrandIcon engine={engines[i].provider} size={14} />
                    {label(engines[i])}
                    <br />
                    <span
                      className={
                        !c.count
                          ? ""
                          : c.hits
                            ? "text-acid"
                            : engines[i].provider === "serper"
                              ? ""
                              : "text-crimson"
                      }
                    >
                      {!c.count
                        ? "Unavailable"
                        : c.count > 1
                          ? c.hits + "/" + c.count + " hits"
                          : c.rank
                            ? "#" + c.rank
                            : c.hits
                              ? "Mentioned"
                              : engines[i].provider === "serper"
                                ? "Absent"
                                : "Omitted"}
                    </span>
                    {c.count > 0 && c.count < trials && (
                      <span className="block text-crimson">
                        {trials - c.count} failed
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          ))}
        {!questions.some((q) => matches(q, filter)) && "No matching questions."}
      </section>
      <section {...panel("Search")}>
        <div className="line">
          <h2>
            <BrandIcon engine="google" size={28} />
            Organic search
          </h2>
          <span className="cap">Google top 10</span>
        </div>
        {search.total ? (
          <>
            <div className="stats grid-cols-2 sm:grid-cols-4">
              {[
                ["Title mentions", search.titles],
                ["Owned domain", search.owned],
                ["Third-party", search.third],
              ].map(([name, n]) => (
                <Stat
                  key={name}
                  label={String(name)}
                  value={rate(+n)}
                  note={n + " of " + search.total + " searches"}
                />
              ))}
              <Stat
                label="Avg. position"
                value={search.average ? "#" + search.average.toFixed(1) : "—"}
                note="First matching title"
              />
            </div>
            <p className="text-ash text-sm my-6">
              Owned results include subdomains. Third-party titles name{" "}
              {brand.name}. One search can include both.
            </p>
            <h3 className="font-serif text-3xl mt-9 mb-2">
              Top Google domains
            </h3>
            <p className="text-ash text-sm mb-5">
              All organic results in positions 1–10, including titles without a
              brand mention. Subdomains are grouped.
            </p>
            <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-4 items-center mb-8">
              <span className="cap">Domain</span>
              <span className="cap">Results</span>
              <span className="cap">Searches</span>
              {search.topDomains.map((d) => (
                <div key={d.domain} className="contents">
                  <span className="border-t border-hairline py-3">
                    <BrandIcon domain={d.domain} />
                    {d.domain}
                  </span>
                  <span className="font-mono text-right text-sm">
                    {d.appearances}
                  </span>
                  <span className="font-mono text-right text-sm">
                    {d.searches}/{search.total}
                  </span>
                </div>
              ))}
            </div>
            {search.matches.length > 0 && (
              <h3 className="font-serif text-3xl mb-5">
                Results featuring {brand.name}
              </h3>
            )}
            {search.matches
              .sort((a, b) => a.position - b.position)
              .map((m, i) => (
                <div className="question" key={i}>
                  <span className="cap">#{m.position}</span>
                  <a
                    className="flex-1"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={m.href}
                  >
                    {m.label} ↗<br />
                    <span className="cap">
                      {m.host} · {m.owned ? "Owned" : "Third-party"}
                    </span>
                  </a>
                  <button
                    className="cap"
                    onClick={() =>
                      open({
                        index: prompts.findIndex(
                          (p) => p.id === m.answer.promptId,
                        ),
                        engine: m.answer,
                        trial: m.answer.trial,
                      })
                    }
                  >
                    Question{" "}
                    {number(
                      prompts.findIndex((p) => p.id === m.answer.promptId),
                    )}{" "}
                    →
                  </button>
                </div>
              ))}
          </>
        ) : (
          "No successful Google searches."
        )}
      </section>
      <section {...panel("Omissions")}>
        <div className="line">
          <h2>Where were you missing?</h2>
          {switcher}
        </div>
        {missing.map(({ p, index, subset }) => {
          const rivals = [...competitors, ...extra].filter(
            (b) => questionCell(subset, b).hits,
          );
          return (
            <button
              key={index}
              className="block text-left py-6 border-t border-hairline w-full"
              onClick={() => open({ index, engine: subset.find(isAnswer)! })}
            >
              <span className="cap">Question {number(index)} / </span>
              <span className={rivals.length ? "text-crimson" : "text-ash"}>
                {rivals.length ? (
                  <>
                    Recommended instead ·{" "}
                    {rivals.map((b, i) => (
                      <span key={b.name} className="inline-block mr-2">
                        <BrandIcon size={15} name={b.name} domain={b.domain} />
                        {b.name}
                        {i < rivals.length - 1 ? "," : ""}
                      </span>
                    ))}
                  </>
                ) : (
                  "No clear recommendation detected"
                )}
              </span>
              <span className="block mt-3">{p.question} →</span>
            </button>
          );
        })}
        {!missing.length &&
          (metrics.successful
            ? "No omissions in answered questions."
            : "No AI answers available.")}
      </section>
      <section {...panel("Next-Steps")}>
        <div className="line">
          <h2>Next steps</h2>
          <span className="cap">All engines</span>
        </div>
        {steps.length === 0 && (
          <p>No recommendations triggered by the available evidence.</p>
        )}
        {steps.map((step, i) => (
          <div key={step.title} className="border-t border-hairline py-6">
            <div className="flex gap-4 items-baseline">
              <span className="cap">{number(i)}</span>
              <h3 className="font-serif text-3xl">{step.title}</h3>
            </div>
            <p className="my-4 max-w-3xl text-[15px] leading-relaxed">
              {step.action}
            </p>
            {step.evidence.map((item, j) => (
              <div key={j} className="py-3 border-l border-hairline pl-5 mb-2">
                <p className="font-mono text-xs text-ash mb-2">{item.detail}</p>
                <p>{item.question}</p>
                {item.href && (
                  <a
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-acid text-xs underline"
                    href={item.href}
                  >
                    {item.href} ↗
                  </a>
                )}
              </div>
            ))}
          </div>
        ))}
      </section>
      {drawer && (
        <Evidence
          showCompetitors={true}
          {...drawer}
          config={{ ...config, competitors: [...competitors, ...extra] }}
          rows={rows}
          label={label}
          close={() => open(null)}
        />
      )}
    </>
  );
}
