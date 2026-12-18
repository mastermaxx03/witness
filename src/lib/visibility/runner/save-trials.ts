import { run } from "./index";
import { neonCache } from "../cache/neon";
import { neon } from "@neondatabase/serverless";
import type { TrialResult, RunConfig, RunnerOptions } from "../types";

// Use with Neon-backed answers and the confirmed run's persisted prompt IDs.
export async function saveTrials(url: string, results: TrialResult[]) {
  if (!results.length) return;
  const sql = neon(url, { fetchOptions: { cache: "no-store" } });
  const rows = results.map((r) => ({
    prompt_id: r.promptId,
    provider: r.provider,
    model: r.model,
    temperature: r.temperature,
    trial_number: r.trial,
    attempt_count: r.attempts,
    ...("answer" in r
      ? { status: "succeeded", answer_cache_id: r.id, cache_hit: r.cacheHit }
      : { status: "failed", error_message: r.error, cache_hit: false }),
  }));
  await sql`
    INSERT INTO run_trials (prompt_id, provider, model, temperature, trial_number, attempt_count,
      status, answer_cache_id, cache_hit, error_message, completed_at)
    SELECT prompt_id, provider, model, temperature, trial_number, attempt_count,
      status, answer_cache_id, cache_hit, error_message, now()
    FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS r(
      prompt_id uuid, provider text, model text, temperature numeric, trial_number smallint,
      attempt_count integer, status text, answer_cache_id uuid, cache_hit boolean, error_message text)
    ON CONFLICT (prompt_id, provider, model, trial_number) DO UPDATE SET
      attempt_count = excluded.attempt_count, status = excluded.status,
      answer_cache_id = excluded.answer_cache_id, cache_hit = excluded.cache_hit,
      temperature = excluded.temperature, error_message = excluded.error_message, completed_at = now() WHERE run_trials.status != 'succeeded'`;
}

// The review layer persists the run and prompts before starting live execution.
export async function runWithNeon(
  url: string,
  config: RunConfig,
  options: Omit<RunnerOptions, "cache">,
) {
  const results = await run(config, { ...options, cache: neonCache(url) });
  await saveTrials(url, results);
  return results;
}
