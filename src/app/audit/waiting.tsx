"use client";
import {
  Check,
  Circle,
  Loader,
  ScanSearch,
  FileText,
  ScanLine,
  ListChecks,
  NotebookPen,
  Save,
  FolderOpen,
  Users,
} from "lucide-react";
import { BrandIcon } from "@/components/brand-icon";
const stages = [
  ["Opening case file", FolderOpen],
  ["Reading product pages", FileText],
  ["Identifying the product and use cases", ScanLine],
  ["Searching for recurring competitors", ScanSearch],
  ["Checking competitor relevance", Users],
  ["Drafting buyer questions", NotebookPen],
  ["Saving draft", Save],
  ["Opening review", ListChecks],
] as const;
export function Indicator({ state }: { state: "done" | "waiting" | "active" }) {
  if (state === "active") {
    return (
      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center text-acid witness-beat">
        <Loader
          aria-label={state}
          size={17}
          className="motion-safe:animate-[spin_1.8s_steps(8)_infinite]"
        />
      </span>
    );
  }
  const Icon = state === "done" ? Check : Circle;
  return <Icon aria-label={state} size={state === "waiting" ? 12 : 17} />;
}
export function DiscoveryWait({
  stage,
  domain,
}: {
  stage: string;
  domain: string;
}) {
  const index = stages.findIndex(([s]) => s === stage);
  return (
    <section aria-busy="true" className="register w-full max-w-xl">
      <div className="flex items-center justify-between text-ash font-mono text-xs uppercase tracking-widest">
        <span>
          <BrandIcon domain={domain} size={24} />
          {domain}
        </span>{" "}
        Discovery
      </div>
      <h1 className="font-serif text-5xl sm:text-6xl mt-7 mb-8">
        Preparing your audit.
      </h1>
      <ol className="border-t border-hairline">
        {stages.map(([name, Icon], i) => {
          const active = i === index;
          return (
            <li
              key={name}
              aria-current={active ? "step" : undefined}
              className={
                "flex items-center gap-4 border-b border-hairline px-3 py-3.5 " +
                (active ? "text-chalk bg-surface" : "text-ash")
              }
            >
              <Icon size={17} aria-hidden />
              <span className="flex-1 text-sm">{name}</span>
              <Indicator
                state={active ? "active" : i < index ? "done" : "waiting"}
              />
            </li>
          );
        })}
      </ol>
      <p className="sr-only" role="status">
        {stage}
      </p>
      <p className="mt-6 text-sm text-ash">
        You’ll review the competitors and questions before any audit queries
        run.
      </p>
    </section>
  );
}
