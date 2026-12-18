import Link from "next/link";
import { progress } from "@/lib/visibility/runner/store";
import { redirect, notFound } from "next/navigation";
import { Wordmark } from "@/components/landing/wordmark";
import { FilmSwitch } from "../../case-file";
import { readReview } from "@/lib/visibility/review/store";
import { auditAccess } from "./actions";
import Review from "./review";
import "./review.css";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata = { title: "Review your audit / WITNESS" };
export default async function ReviewPage({
  params,
}: {
  params: { id: string };
}) {
  if (!(await auditAccess())) notFound();
  const record = await readReview(params.id);
  if (!record) {
    if (await progress(params.id)) redirect("/audit/" + params.id + "/run");
    notFound();
  }
  return (
    <div className="witness min-h-screen bg-obsidian text-chalk">
      <div className="film-grain" aria-hidden="true" />
      <header className="border-b border-hairline">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <Wordmark />
          <FilmSwitch />
        </div>
      </header>
      <main className="review max-w-6xl mx-auto px-5 sm:px-8 pb-20">
        <div className="flex justify-between gap-4 items-center mt-8 text-ash font-mono text-xs">
          <Link className="hover:text-chalk break-all" href="/audit">
            ← Change URL ({record.draft.domain})
          </Link>
          <span className="whitespace-nowrap uppercase tracking-widest text-[10px]">
            Case file // 02
          </span>
        </div>
        <div className="pt-8 pb-7 border-b border-hairline">
          <h1 className="font-serif text-5xl sm:text-6xl tracking-tight">
            Review your audit.
          </h1>
          <p className="text-ash text-[15px] mt-2">
            Make sure we’re asking the right questions.
          </p>
        </div>
        <Review key={params.id} id={params.id} {...record} />
      </main>
    </div>
  );
}
