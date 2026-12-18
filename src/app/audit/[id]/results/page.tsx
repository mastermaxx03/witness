import { BrandIcon } from "@/components/brand-icon";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { auditAccess } from "../review/actions";
import { snapshot } from "@/lib/visibility/runner/store";
import { Wordmark } from "@/components/landing/wordmark";
import { FilmSwitch } from "../../case-file";
import Dossier from "./dossier";
import "./report.css";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata = { title: "Audit dossier / WITNESS" };
export default async function Results({
  params: { id },
}: {
  params: { id: string };
}) {
  if (!(await auditAccess())) notFound();
  const s = await snapshot(id);
  if (!s) notFound();
  if (!s.end || s.status === "failed") redirect("/audit/" + id + "/run");
  return (
    <div className="witness min-h-screen bg-obsidian text-chalk">
      <div className="film-grain" aria-hidden />
      <header className="border-b border-hairline">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <Wordmark />
          <FilmSwitch />
        </div>
      </header>
      <main className="report max-w-6xl mx-auto px-5 sm:px-8 pb-24">
        <div className="flex justify-between cap mt-12">
          <span>
            Audit dossier &nbsp; / &nbsp;{" "}
            {new Date(s.end).toLocaleDateString("en-GB", {
              timeZone: "UTC",
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </span>
          <Link href="/audit">New audit ↗</Link>
        </div>
        <div className="sm:flex justify-between items-end my-7">
          <h1 className="font-serif text-7xl sm:text-8xl tracking-tight">
            <BrandIcon domain={s.config.brand.domain} size={42} />
            {s.config.brand.name}.
          </h1>
          <p className="cap mt-3">
            {s.config.brand.domain} · {s.config.prompts.length} questions ·{" "}
            {s.config.trialsPerQuestion}× sampling
          </p>
        </div>
        {s.status === "partial" && (
          <Link
            className="block text-crimson mb-5"
            href={"/audit/" + id + "/run"}
          >
            Partial results · Review failed queries and retry →
          </Link>
        )}
        <Dossier completed={s.end} config={s.config} rows={s.rows} />
      </main>
    </div>
  );
}
