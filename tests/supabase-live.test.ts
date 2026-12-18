import { it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import {
  database,
  readReview,
  writeReview,
} from "@/lib/visibility/review/store";
import { launch, progress, snapshot } from "@/lib/visibility/runner/store";

it.skipIf(process.env.WITNESS_VALIDATE_SUPABASE !== "1")(
  "audits a copy of five reviewed Supabase prompts",
  async () => {
    const source = await readReview("d6890d93-1871-4564-9867-3e55c04d6899");
    if (!source) throw Error("Missing source");
    const draft = {
      ...source.draft,
      providers: ["gemini", "serper"],
      trialsPerQuestion: 1 as const,
      prompts: source.draft.prompts.map((p) => ({ ...p, id: randomUUID() })),
    };
    expect(draft.prompts).toHaveLength(5);
    expect(draft.domain).toBe("supabase.com");
    const id = randomUUID();
    console.log(
      id,
      draft.prompts.map((p) => p.question),
    );
    const sql = database();
    await sql`insert into runs(id,input_url,domain,status,question_count,is_directory) values(${id},'https://supabase.com','supabase.com','review',5,false)`;
    const saved = await writeReview(id, "", draft, true);
    expect(saved.version).toBeTruthy();
    await launch(id, saved.version!);
    const result = await progress(id);
    console.log(JSON.stringify(result));
    const s = await snapshot(id);
    console.log(
      s?.rows.map((t) =>
        "answer" in t
          ? [
              t.provider,
              t.prompt.slice(0, 30),
              t.answer.slice(0, 180),
              t.answer.match(/^.*supabase.*$/gim)?.map((x) => x.slice(0, 140)),
            ]
          : t.error,
      ),
    );
    expect(result?.status).toBe("completed");
    expect(result?.done).toBe(10);
    expect(await launch(id, saved.version!)).toBe(false);
  },
  600000,
);
