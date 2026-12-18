import { BrandIcon } from "@/components/brand-icon";
import { recent } from "@/lib/visibility/runner/store";
import { displayGeo } from "@/lib/visibility/geo";
import { auditAccess } from "./[id]/review/actions";
import Link from "next/link";
import { Suspense } from "react";
import { engineOptions } from "@/lib/visibility/review/engines";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
import { Wordmark } from "@/components/landing/wordmark";
import { CaseFile, FilmSwitch } from "./case-file";

export const metadata = { title: "New case file / WITNESS" };

function SourceFragments() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-14 hidden select-none grid-cols-[repeat(2,min(17vw,220px))] justify-between gap-y-[17rem] text-left font-mono text-xs tracking-widest text-ash/70 lg:grid"
    >
      {["REDDIT THREAD", "PRODUCT DOCS", "G2 CATEGORY", "SERP #1"].map((label) => (
        <div key={label} className="border-y border-hairline/80 py-4">
          <div className="flex justify-between">
            <span>{label}</span>
            <span>[ ? ]</span>
          </div>
          <div className="mt-4 h-1.5 bg-chalk/[0.07]" />
          <div className="mt-2.5 h-1.5 w-[71%] bg-chalk/[0.07]" />
        </div>
      ))}
    </div>
  );
}

export default function Audit() {
  return (
    <div className="witness min-h-screen bg-obsidian text-chalk selection:bg-chalk selection:text-obsidian">
      <div className="film-grain" aria-hidden="true" />
      <header className="border-b border-hairline">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <Wordmark />
          <FilmSwitch />
        </div>
      </header>
      <main className="audit-start min-h-[calc(100svh-65px)] flex flex-col items-center justify-center px-5 py-9 sm:py-10">
        <div className="relative w-full text-center audit-intro">
          <SourceFragments />
          <p className="font-mono uppercase text-[11px] tracking-[.2em] text-ash">
            Case file // 01
          </p>
          <h1 className="font-serif text-[clamp(40px,7.5vw,62px)] leading-[1.02] tracking-[-.02em] mt-4">
            What are they saying
            <br />
            <em>about your product?</em>
          </h1>
          <p className="max-w-[370px] mx-auto mt-4 text-[15px] leading-relaxed text-ash text-balance">
            We’ll scan your site to draft buyer questions and identify your
            rivals.
          </p>
        </div>
        <CaseFile
          witnesses={engineOptions()
            .filter((o) => o.available)
            .map((o) => o.label)}
        />
      </main>
      <section
        id="recent"
        className="max-w-3xl mx-auto px-5 pb-24 pt-10 border-t border-hairline"
      >
        <h2 className="font-serif text-5xl mb-8">Recent audits</h2>
        <Suspense fallback={<p>Loading dossiers…</p>}>
          <History />
        </Suspense>
      </section>
    </div>
  );
}

async function History() {
  if (!process.env.DATABASE_URL || !(await auditAccess()))
    return <p>History is unavailable in this preview.</p>;
  const reports = await recent().catch(() => null);
  if (!reports) return <p>Couldn’t load recent audits. Reload to retry.</p>;
  if (!reports.length)
    return (
      <p className="text-ash">
        Running audits and finished dossiers will appear here.
      </p>
    );
  return reports.map((r) => (
    <Link
      key={r.id}
      prefetch={false}
      href={"/audit/" + r.id + (r.status === "completed" ? "/results" : "/run")}
      className="flex items-center gap-4 py-5 border-t border-hairline hover:bg-surface font-mono text-xs"
    >
      <span className="font-serif text-3xl flex-1 break-all">
        <BrandIcon domain={r.domain} size={24} />
        {r.name}
      </span>
      {r.status === "completed" ? (
        <span>GEO {displayGeo(r.score)}</span>
      ) : (
        <span className={r.status === "running" ? "" : "text-crimson"}>
          {r.status.toUpperCase()} · {r.done}/{r.total}
        </span>
      )}
      <span className="text-ash">
        {new Date(r.end ?? r.start).toISOString().slice(0, 10)}
      </span>
      →
    </Link>
  ));
}
