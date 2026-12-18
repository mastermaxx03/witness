import { notFound } from "next/navigation";
import { localPreview } from "../review/actions";
import { progress } from "@/lib/visibility/runner/store";
import { Wordmark } from "@/components/landing/wordmark";
import { FilmSwitch } from "../../case-file";
import Monitor from "./monitor";
export const metadata = { title: "Audit progress / WITNESS" };
export default async function RunPage({ params }: { params: { id: string } }) {
  if (!(await localPreview())) notFound();
  const data = await progress(params.id);
  if (!data) notFound();
  return (
    <div className="witness min-h-screen bg-obsidian text-chalk">
      <div className="film-grain" aria-hidden="true" />
      <header className="border-b border-hairline">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-14 flex items-center justify-between">
          <Wordmark />
          <FilmSwitch />
        </div>
      </header>
      <Monitor initial={data} id={params.id} />
    </div>
  );
}
