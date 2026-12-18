import { database } from "../review/store";
import type { DiscoveryInput, DiscoveryResult } from "../types";
import { domain } from "./domains";

export async function beginRun(input: DiscoveryInput) {
  const url = process.env.DATABASE_URL;
  if (!url || !/^postgres(ql)?:\/\//.test(url)) return null;
  const sql = database();
  const [row] =
    await sql`INSERT INTO runs(input_url,domain,question_count,trials_per_question)
 VALUES(${input.url},${domain(input.url)},${input.questionCount ?? 10},${input.trialsPerQuestion ?? 1}) RETURNING id`;
  const id: string = row.id;
  return {
    id,
    async fail() {
      await sql`UPDATE runs SET status='failed' WHERE id=${id} AND status='discovering'`;
    },
    async save(draft: DiscoveryResult) {
      await sql.transaction([
        sql`UPDATE runs SET status='review',brand_name=${draft.name},category=${draft.category},is_directory=${draft.isDirectory},
 review_state=${JSON.stringify({ warnings: draft.warnings })}::jsonb, use_cases=${JSON.stringify(draft.useCases)}::jsonb,competitors=${JSON.stringify(draft.competitors)}::jsonb WHERE id=${id}`,
        ...draft.prompts.map(
          (
            p,
            i,
          ) => sql`INSERT INTO prompts(id,run_id,question,use_case,position)
 VALUES(${p.id},${id},${p.question},${p.useCase ?? null},${i})`,
        ),
      ]);
    },
  };
}
