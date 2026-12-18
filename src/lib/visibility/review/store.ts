import { neon } from "@neondatabase/serverless";
import { randomUUID } from "node:crypto";
import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";
import type { ReviewDraft, Engine, Prompt } from "../types";
import { dedupeCompetitors } from "../discovery/competitors";
import { engineOptions } from "./engines";
import { issue } from "./rules";
import { confirm } from "../runner/confirm";

export function database() {
  // The default 250ms connection attempt expired before Neon replied on this network.
  setDefaultAutoSelectFamilyAttemptTimeout(3000);
  return neon(process.env.DATABASE_URL!, {
    fetchOptions: { cache: "no-store" },
  });
}

export async function readReview(id: string) {
  if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) return null;
  const sql = database();
  const [row] = await sql`SELECT r.*,
 (SELECT json_agg(json_build_object('id',p.id,'question',p.question,'useCase',p.use_case) ORDER BY position) FROM prompts p WHERE p.run_id=r.id) AS prompts
 FROM runs r WHERE r.id=${id} AND status='review'`;
  if (!row) return null;
  const options = engineOptions();
  const enabled = options.filter((o) => o.available).map((o) => o.provider);
  const providers = row.engines.length
    ? row.engines
        .map((e: Engine) => e.provider)
        .filter((p: string) => enabled.includes(p))
    : enabled;
  const draft: ReviewDraft = {
    name: row.brand_name,
    domain: row.domain,
    category: row.category,
    isDirectory: row.is_directory,
    useCases: row.use_cases,
    competitors: dedupeCompetitors(row.competitors),
    prompts: row.prompts ?? [],
    questionCount: row.question_count,
    trialsPerQuestion: row.trials_per_question,
    warnings: row.review_state.warnings ?? [],
    providers,
    manual: row.review_state.manual ?? false,
    generatedUses: row.review_state.generatedUses ?? row.use_cases,
  };
  return {
    draft,
    version: String(row.review_state.version ?? ""),
    confirmed: !!row.confirmed_at,
    options,
  };
}

export async function writeReview(
  id: string,
  version: string,
  d: ReviewDraft,
  final: boolean,
) {
  const options = engineOptions();
  const error = issue(d, options);
  if (error) return { error };
  const engines = options
    .filter((o) => d.providers.includes(o.provider))
    .map(({ provider, model, temperature }) => ({
      provider,
      model,
      temperature,
    }));
  if (final) confirm(d, engines);
  const sql = database();
  const next = randomUUID();
  const state = {
    version: next,
    manual: d.manual,
    generatedUses: d.generatedUses,
    warnings: d.warnings,
  };
  const prompts = d.prompts.map((p: Prompt, position) => ({
    id: p.id,
    question: p.question.trim(),
    use_case: p.useCase ?? null,
    position,
  }));
  // Revision guard protects both prompt replacement and the run from stale tabs.
  const [updated] = await sql.transaction([
    sql`UPDATE runs SET brand_name=${d.name.trim()}, category=${d.category.trim()},use_cases=${JSON.stringify(d.useCases)}::jsonb,
 competitors=${JSON.stringify(d.competitors)}::jsonb, engines=${JSON.stringify(engines)}::jsonb,
 trials_per_question=${d.trialsPerQuestion},review_state=${JSON.stringify(state)}::jsonb,
 confirmed_at=CASE WHEN ${final} THEN now() ELSE NULL END
 WHERE id=${id} AND domain=${d.domain} AND status='review' AND coalesce(review_state->>'version','')=${version}
 AND NOT EXISTS (SELECT 1 FROM run_trials t JOIN prompts p ON t.prompt_id=p.id WHERE p.run_id=runs.id)
 RETURNING id`,
    sql`DELETE FROM prompts WHERE run_id=${id} AND EXISTS(SELECT 1 FROM runs WHERE id=${id} AND review_state->>'version'=${next})`,
    sql`INSERT INTO prompts(id,run_id,question,use_case,position,source)
 SELECT p.id,r.id,p.question,p.use_case,p.position,${d.manual ? "reviewed" : "generated"} FROM runs r
 CROSS JOIN jsonb_to_recordset(${JSON.stringify(prompts)}::jsonb) AS p(id uuid, question text,use_case text,position int)
 WHERE r.id=${id} AND review_state->>'version'=${next}`,
  ]);
  return updated.length
    ? { version: next }
    : { error: "Draft changed elsewhere. Reload before editing." };
}
