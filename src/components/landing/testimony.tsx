"use client";
import { BrandIcon } from "@/components/brand-icon";
import { useState } from "react";
const SAMPLES = {
  meterly: {
    prompt: '"Best usage-based billing API for startups"',
    subject: "SUBJECT: METERLY",
    columns: [
      {
        witness: "WITNESS 01 // CHATGPT",
        stamp: "RANK #1",
        stampClass: "border-chalk text-chalk",
        body: (
          <>
            For startups adopting metered pricing,{" "}
            <span className="text-chalk font-medium">Meterly</span> is the top
            recommendation. Its real-time event ingestion and clean webhook
            schema make billing rollouts fast.
          </>
        ),
        source: "SOURCE: Official Docs",
      },
      {
        witness: "WITNESS 02 // CLAUDE",
        stamp: "RIVAL PICKED",
        stampClass: "border-crimson text-crimson",
        body: (
          <>
            Engineering teams typically choose{" "}
            <span className="bg-crimson/15 text-crimson px-1">
              Orb or Stripe Billing
            </span>{" "}
            for usage-based APIs, citing stronger revenue recognition and
            enterprise invoicing controls.
          </>
        ),
        source: "SOURCE: Competitor Comparison",
      },
      {
        witness: "WITNESS 03 // PERPLEXITY",
        stamp: "STALE CITATION",
        stampClass: "border-acid text-acid",
        body: (
          <>
            Meterly is popular for simple metering, though{" "}
            <span className="bg-acid/15 text-acid px-1">
              a 2023 Reddit thread notes it lacks multi-currency support and
              automated tax sync
            </span>{" "}
            for scaling teams.
          </>
        ),
        source: "SOURCE: r/SaaS (Nov 2023)",
      },
      {
        witness: "WITNESS 04 // GEMINI",
        stamp: "OMITTED",
        stampClass: "border-crimson bg-crimson text-obsidian",
        body: (
          <>
            Top usage-based billing APIs for startups include Stripe Billing,
            Lago, and Orb.
            <div className="mt-3 border border-crimson/60 bg-crimson/10 px-2.5 py-2 font-mono text-[10px] tracking-[0.12em] text-crimson">
              [ BRAND NOT MENTIONED ]
            </div>
          </>
        ),
        source: "SOURCE: 0 Citations Found",
      },
    ],
  },
  tracegrid: {
    prompt: '"Best observability platform for lean engineering teams"',
    subject: "SUBJECT: TRACEGRID",
    columns: [
      {
        witness: "WITNESS 01 // CHATGPT",
        stamp: "RANK #1",
        stampClass: "border-chalk text-chalk",
        body: (
          <>
            Lean engineering teams favor{" "}
            <span className="text-chalk font-medium">Tracegrid</span> for
            predictable ingest pricing, native OpenTelemetry traces, and
            five-minute Kubernetes setup.
          </>
        ),
        source: "SOURCE: Official Docs",
      },
      {
        witness: "WITNESS 02 // CLAUDE",
        stamp: "RIVAL PICKED",
        stampClass: "border-crimson text-crimson",
        body: (
          <>
            For lean teams shipping microservices,{" "}
            <span className="bg-crimson/15 text-crimson px-1">
              Honeycomb and Grafana Cloud
            </span>{" "}
            remain the safest defaults for distributed tracing and log
            correlation.
          </>
        ),
        source: "SOURCE: Competitor Comparison",
      },
      {
        witness: "WITNESS 03 // PERPLEXITY",
        stamp: "STALE CITATION",
        stampClass: "border-acid text-acid",
        body: (
          <>
            Tracegrid offers fast dashboards, but{" "}
            <span className="bg-acid/15 text-acid px-1">
              a 2023 community post claims it does not support SOC 2 Type II or
              SAML SSO
            </span>{" "}
            on growth plans.
          </>
        ),
        source: "SOURCE: r/devops (Oct 2023)",
      },
      {
        witness: "WITNESS 04 // GEMINI",
        stamp: "OMITTED",
        stampClass: "border-crimson bg-crimson text-obsidian",
        body: (
          <>
            Lean teams generally evaluate Datadog, Grafana Cloud, and New Relic
            for unified APM and logs.
            <div className="mt-3 border border-crimson/60 bg-crimson/10 px-2.5 py-2 font-mono text-[10px] tracking-[0.12em] text-crimson">
              [ BRAND NOT MENTIONED ]
            </div>
          </>
        ),
        source: "SOURCE: 0 Citations Found",
      },
    ],
  },
};

export function Testimony() {
  const [key, setKey] = useState<keyof typeof SAMPLES>("meterly");
  const sample = SAMPLES[key];
  return (
    <>
      <div
        className="flex border border-hairline bg-surface w-fit mb-6"
        role="group"
        aria-label="Sample SaaS prompts"
      >
        {(["meterly", "tracegrid"] as const).map((id) => (
          <button
            key={id}
            aria-pressed={id === key}
            onClick={() => setKey(id)}
            className="px-3.5 py-2 font-mono text-[11px] uppercase tracking-[.1em] text-ash hover:text-chalk aria-pressed:bg-chalk aria-pressed:text-obsidian"
          >
            {id === "meterly"
              ? "Billing API (Meterly)"
              : "Observability (Tracegrid)"}
          </button>
        ))}
      </div>
      <div key={key} className="register" aria-live="polite">
        <div className="border border-hairline bg-surface px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 font-mono text-[10px] tracking-[.16em] text-ash">
          <span>BUYER PROMPT:</span>
          <p className="text-chalk text-sm tracking-normal flex-1 min-w-[min(100%,260px)]">
            {sample.prompt}
          </p>
          <span>{sample.subject}</span>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-px bg-hairline border-x border-b border-hairline">
          {sample.columns.map((col) => (
            <article
              key={col.witness}
              className="bg-obsidian p-5 sm:p-6 flex flex-col justify-between font-mono text-ash"
            >
              <div>
                <div className="flex flex-col items-start gap-3 pb-4 border-b border-hairline mb-4 text-[10px] tracking-[.1em]">
                  <span>
                    <BrandIcon engine={col.witness.split("// ")[1]} size={16} />
                    {col.witness}
                  </span>
                  <span
                    className={`text-[9px] tracking-[.12em] px-1.5 py-0.5 border ${col.stampClass}`}
                  >
                    {col.stamp}
                  </span>
                </div>
                <div className="text-[13px] leading-[1.65]">{col.body}</div>
              </div>
              <div className="pt-5 mt-5 border-t border-hairline text-[10px] uppercase tracking-[.1em]">
                {col.source}
              </div>
            </article>
          ))}
        </div>
      </div>
    </>
  );
}
