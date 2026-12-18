import { FilmStripBackdrop } from "@/components/landing/film-strip-backdrop";
import { Wordmark } from "@/components/landing/wordmark";
import { BrandIcon } from "@/components/brand-icon";
import Link from "next/link";

import { Reel, ThemeSwitch } from "@/components/landing/reel";
import { Testimony } from "@/components/landing/testimony";

export default function Home() {
  return (
    <div className="witness bg-obsidian text-chalk selection:bg-chalk selection:text-obsidian">
      <div className="film-grain" aria-hidden="true" />
      <header className="sticky top-0 z-40 bg-obsidian border-b border-hairline">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <Wordmark />

          <div className="flex items-center gap-3 sm:gap-5 lg:gap-7">
            <nav className="hidden lg:flex items-center gap-6 font-mono text-[13px] uppercase tracking-[0.12em] text-ash">
              <a href="#contradictions" className="hover:text-chalk">
                Contradictions
              </a>
              <a href="#exhibits" className="hover:text-chalk">
                Exhibits
              </a>
              <a href="#process" className="hover:text-chalk">
                Process
              </a>
              <a className="hover:text-chalk" href="/audit#recent">
                Recent audits
              </a>
            </nav>
            <ThemeSwitch />

            <a
              href="/audit"
              className="btn-chalk px-3 sm:px-4 py-2 font-mono text-xs sm:text-[13px] font-medium uppercase tracking-[0.12em]"
            >
              Get started
            </a>
          </div>
        </div>
      </header>

      <main>
        <section className="relative isolate min-h-[calc(100svh-65px)] flex flex-col justify-center py-14 sm:py-16 px-5 sm:px-8">
          <FilmStripBackdrop />
          <div className="max-w-5xl mx-auto w-full text-center flex flex-col items-center">
            <p className="font-mono text-[11px] tracking-[0.2em] uppercase text-ash mb-8 sm:mb-10">
              AI SEARCH VISIBILITY FOR SAAS
            </p>

            <Reel />
            <p className="mt-8 sm:mt-10 text-[15px] sm:text-base text-ash max-w-[560px] leading-relaxed font-normal">
              Four models. Four versions of the truth. Find out where AI puts
              your product on the shortlist, and where it writes you out.
            </p>

            <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-5 sm:gap-7">
              <a
                href="/audit"
                className="btn-chalk px-7 py-3.5 font-mono text-xs font-medium uppercase tracking-[0.14em] inline-flex items-center gap-2.5"
              >
                <span>Get started</span>
                <span aria-hidden="true">→</span>
              </a>

              <a
                href="#contradictions"
                className="font-mono text-xs uppercase tracking-[0.12em] text-ash hover:text-chalk underline underline-offset-4 decoration-hairline hover:decoration-chalk"
              >
                View sample brief
              </a>
            </div>

            <p className="mt-6 font-mono text-[11px] tracking-[0.08em] text-ash/80">
              Sample audit · 4 AI engines · 1 buyer prompt
            </p>
          </div>
        </section>

        <section
          id="contradictions"
          className="min-h-[calc(100svh-65px)] flex flex-col justify-center border-t border-hairline py-16 sm:py-20 px-5 sm:px-8"
        >
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div>
                <p className="font-mono text-[11px] tracking-[0.18em] uppercase text-ash mb-3">
                  THE CONTRADICTION
                </p>
                <h2 className="font-serif text-4xl sm:text-5xl lg:text-[56px] leading-[1.04] tracking-[-0.02em] text-chalk">
                  One buyer prompt.{" "}
                  <span className="italic">Four conflicting stories.</span>
                </h2>
              </div>
            </div>
            <Testimony />
          </div>
        </section>
        <section
          id="exhibits"
          className="min-h-[calc(100svh-65px)] flex flex-col justify-center border-t border-hairline py-16 sm:py-20 px-5 sm:px-8"
        >
          <div className="max-w-6xl mx-auto">
            <div className="max-w-3xl mb-12 sm:mb-16">
              <p className="font-mono text-[11px] tracking-[0.18em] uppercase text-ash mb-3">
                THE EXHIBITS
              </p>
              <h2 className="font-serif text-4xl sm:text-5xl lg:text-[54px] leading-[1.05] tracking-[-0.02em] text-chalk">
                Where SaaS pipeline disappears before a click ever happens.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 border border-hairline divide-y md:divide-y-0 md:divide-x divide-hairline bg-surface/40">
              <article className="p-7 sm:p-9 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.16em] uppercase text-ash pb-5 border-b border-hairline">
                    <span>EXHIBIT 01</span>
                    <span className="text-crimson">OMISSION</span>
                  </div>
                  <h3 className="mt-6 font-serif text-2xl sm:text-[28px] leading-[1.15] text-chalk">
                    Invisible on high-intent prompts.
                  </h3>
                  <p className="mt-4 text-sm text-ash leading-relaxed">
                    Buyers ask AI to build their shortlist before opening a
                    search engine. If a model omits your product, you never
                    enter the evaluation.
                  </p>
                </div>
                <div className="mt-8 pt-4 border-t border-hairline flex items-center justify-between font-mono text-[10px] tracking-[0.14em] uppercase text-ash">
                  <span>SIGNAL</span>
                  <span className="text-crimson">0% MENTION · OMISSIONS TAB</span>
                </div>
              </article>

              <article className="p-7 sm:p-9 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.16em] uppercase text-ash pb-5 border-b border-hairline">
                    <span>EXHIBIT 02</span>
                    <span className="text-crimson">DISPLACEMENT</span>
                  </div>
                  <h3 className="mt-6 font-serif text-2xl sm:text-[28px] leading-[1.15] text-chalk">
                    Competitors owning your narrative.
                  </h3>
                  <p className="mt-4 text-sm text-ash leading-relaxed">
                    Language models recycle framing from third-party listicles
                    and rival comparison pages. Your positioning gets rewritten
                    without you in the room.
                  </p>
                </div>
                <div className="mt-8 pt-4 border-t border-hairline flex items-center justify-between font-mono text-[10px] tracking-[0.14em] uppercase text-ash">
                  <span>SIGNAL</span>
                  <span className="text-chalk">SHARE OF VOICE · RIVALS</span>
                </div>
              </article>

              <article className="p-7 sm:p-9 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.16em] uppercase text-ash pb-5 border-b border-hairline">
                    <span>EXHIBIT 03</span>
                    <span className="text-acid">STALE RECORD</span>
                  </div>
                  <h3 className="mt-6 font-serif text-2xl sm:text-[28px] leading-[1.15] text-chalk">
                    Hallucinated pricing and stale docs.
                  </h3>
                  <p className="mt-4 text-sm text-ash leading-relaxed">
                    One outdated Reddit thread or archived changelog can make an
                    AI tell enterprise buyers you lack SOC 2, SSO, or core
                    integrations.
                  </p>
                </div>
                <div className="mt-8 pt-4 border-t border-hairline flex items-center justify-between font-mono text-[10px] tracking-[0.14em] uppercase text-ash">
                  <span>SIGNAL</span>
                  <span className="text-acid">CITED SOURCES · TRANSCRIPT</span>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section
          id="process"
          className="min-h-[calc(100svh-65px)] flex flex-col justify-center border-t border-hairline py-16 sm:py-20 px-5 sm:px-8 bg-surface/30"
        >
          <div className="max-w-6xl mx-auto">
            <div className="max-w-3xl mb-12 sm:mb-16">
              <p className="font-mono text-[11px] tracking-[0.18em] uppercase text-ash mb-3">
                HOW IT WORKS
              </p>
              <h2 className="font-serif text-4xl sm:text-5xl lg:text-[54px] leading-[1.05] tracking-[-0.02em] text-chalk">
                From blind spot to full transcript in three steps.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 border-y border-hairline divide-y md:divide-y-0 md:divide-x divide-hairline">
              <div className="pt-8 pb-7 md:pr-8 flex flex-col justify-between">
                <div>
                  <div className="font-mono text-4xl sm:text-5xl font-normal tracking-tight text-chalk/90 mb-5">
                    01
                  </div>
                  <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-chalk mb-3">
                    01 / SET THE RECORD
                  </h3>
                  <p className="text-sm text-ash leading-relaxed">
                    Enter your SaaS URL to extract use cases, real competitors,
                    and unbranded buyer questions, then edit everything before
                    a single query runs.
                  </p>
                </div>
                <dl className="mt-8 pt-5 border-t border-hairline space-y-2.5 font-mono text-[11px]">
                  <div className="flex justify-between gap-3">
                    <dt className="text-ash uppercase tracking-[0.12em]">
                      Discovery
                    </dt>
                    <dd className="text-chalk text-right">
                      Site + Google SERP
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ash uppercase tracking-[0.12em]">
                      Prompts
                    </dt>
                    <dd className="text-chalk text-right">
                      5, 10, or 20 unbranded
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ash uppercase tracking-[0.12em]">
                      Review
                    </dt>
                    <dd className="text-acid text-right">
                      Human approval gate
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="pt-8 pb-7 md:px-8 flex flex-col justify-between">
                <div>
                  <div className="font-mono text-4xl sm:text-5xl font-normal tracking-tight text-chalk/90 mb-5">
                    02
                  </div>
                  <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-chalk mb-3">
                    02 / INTERROGATE WITNESSES
                  </h3>
                  <p className="text-sm text-ash leading-relaxed">
                    Witness runs your prompt set across ChatGPT Search, Gemini,
                    Google AI Overviews, and organic Google Search with optional
                    repeat sampling.
                  </p>
                </div>
                <div className="mt-8 pt-5 border-t border-hairline space-y-3 font-mono text-[11px]">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-chalk">
                    <span className="inline-flex items-center">
                      <BrandIcon engine="chatgpt" size={14} />
                      ChatGPT
                    </span>
                    <span className="inline-flex items-center">
                      <BrandIcon engine="gemini" size={14} />
                      Gemini
                    </span>
                    <span className="inline-flex items-center">
                      <BrandIcon engine="ai-overviews" size={14} />
                      AI Overviews
                    </span>
                    <span className="inline-flex items-center">
                      <BrandIcon engine="google" size={14} />
                      Search
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 pt-1">
                    <span className="text-ash uppercase tracking-[0.12em]">
                      Sampling
                    </span>
                    <span className="text-chalk text-right">
                      1×, 2×, or 3× trials
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-8 pb-7 md:pl-8 flex flex-col justify-between">
                <div>
                  <div className="font-mono text-4xl sm:text-5xl font-normal tracking-tight text-chalk/90 mb-5">
                    03
                  </div>
                  <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-chalk mb-3">
                    03 / RECEIVE THE DOSSIER
                  </h3>
                  <p className="text-sm text-ash leading-relaxed">
                    Inspect a deterministic 0-100 GEO Score, untracked rivals,
                    omission gaps, and word-for-word Markdown transcripts with
                    cited links.
                  </p>
                </div>
                <dl className="mt-8 pt-5 border-t border-hairline space-y-2.5 font-mono text-[11px]">
                  <div className="flex justify-between gap-3">
                    <dt className="text-ash uppercase tracking-[0.12em]">
                      Scoring
                    </dt>
                    <dd className="text-chalk text-right">
                      Mention + rank + link
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ash uppercase tracking-[0.12em]">
                      Evidence
                    </dt>
                    <dd className="text-chalk text-right">
                      Highlighted answers
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ash uppercase tracking-[0.12em]">
                      Export
                    </dt>
                    <dd className="text-chalk text-right">
                      Print PDF · MD · JSON
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="mt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-mono text-[11px] uppercase tracking-[0.12em] text-ash">
              <div>
                GEO SCORE FORMULA:{" "}
                <span className="text-chalk">+55 MENTION</span> ·{" "}
                <span className="text-chalk">+30 RANK #1</span> ·{" "}
                <span className="text-acid">+15 DOMAIN CITATION</span>
              </div>
              <Link
                href="/audit"
                className="text-chalk hover:underline underline-offset-4 shrink-0"
              >
                Open a case file →
              </Link>
            </div>
          </div>
        </section>

        <section className="relative isolate min-h-[calc(100svh-145px)] flex flex-col justify-center border-t border-hairline py-20 sm:py-24 px-5 sm:px-8">
          <FilmStripBackdrop quiet />
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="font-serif text-4xl sm:text-6xl lg:text-[64px] leading-[1.04] tracking-[-0.02em] text-chalk mb-10">
              They&apos;re already talking about your category.{" "}
              <span className="italic">See if you&apos;re in the story.</span>
            </h2>
            <a
              href="/audit"
              className="btn-chalk px-8 py-4 font-mono text-xs font-medium uppercase tracking-[0.14em] inline-flex items-center gap-2.5"
            >
              <span>Get started</span>
              <span aria-hidden="true">→</span>
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-hairline py-8 px-5 sm:px-8 bg-obsidian">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 font-mono text-[11px] tracking-[0.12em] uppercase text-ash">
          <div className="flex items-center gap-4">
            <span className="text-chalk font-semibold tracking-[0.2em]">
              WITNESS
            </span>
            <span className="text-hairline">/</span>
            <span>© 2026 Witness Inc.</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a href="#process" className="hover:text-chalk">
              Methodology
            </a>
            <a href="/audit#recent" className="hover:text-chalk">
              Recent audits
            </a>
            <a href="#exhibits" className="hover:text-chalk">
              Exhibits
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
