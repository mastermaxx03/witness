import type { Job, TrialResult } from "../types";
import { database } from "../review/store";
import { geminiInterval } from "../review/rules";
import { snapshot } from "./store";
import { jobsFor } from "./index";
import { identity } from "./audit";
import {
  isBrightDataProvider,
  brightDataDataset,
  submitBrightData,
  pollBrightData,
} from "./brightdata";
import { neonCache } from "../cache/neon";
import { saveTrials } from "./save-trials";
import { adapters } from "./providers";
import { request, ProviderError, retryDelay } from "./retry";

export type Launch = {
  id: string;
  version: string;
  previous: string | null;
  status: string;
};
export async function claim(input: Launch, owner: string) {
  const { id, version, status, previous } = input;
  const sql = database();
  const [claimed] =
    await sql`UPDATE runs SET status='running',workflow_id=${owner},completed_at=null,confirmed_at=now()
 WHERE id=${id} AND status=${status} AND status IN ('review','failed','partial')
 AND workflow_id IS NOT DISTINCT FROM ${previous} AND review_state->>'version'=${version} AND confirmed_at IS NOT NULL RETURNING id`;
  const run = await snapshot(id);
  // Redelivery after a committed claim is safe. A competing workflow exits here.
  if (
    !run ||
    (!claimed && (run.workflowId !== owner || run.status !== "running"))
  )
    return null;
  const jobs = jobsFor(run.config);
  const done = new Set(run.rows.filter((r) => "answer" in r).map(identity));
  const lanes: Job[][] = [];
  for (const engine of run.config.engines) {
    const pending = jobs.filter(
      (j) =>
        j.provider === engine.provider &&
        j.model === engine.model &&
        !done.has(identity(j)),
    );
    const parallel =
      engine.provider === "serper"
        ? 3
        : isBrightDataProvider(engine.provider)
          ? 5
          : 1;
    for (let i = 0; i < Math.min(parallel, pending.length); i++)
      lanes.push(pending.filter((_, n) => n % parallel === i));
  }
  return { lanes, total: jobs.length };
}
export async function finalize(id: string, owner: string, total: number) {
  const sql = database();
  await sql`update runs set completed_at=now(),status=(select case count(*) when 0 then 'failed' when ${total} then 'completed' else 'partial' end from run_trials t join prompts p on p.id=t.prompt_id where p.run_id=${id} and t.status='succeeded') where id=${id} and status='running' and workflow_id=${owner}`;
}

// Serialize Gemini starts across serverless instances, releasing the DB lock before waiting.
async function geminiWait(j: Job) {
  const sql = database();
  const [, reserved] = await sql.transaction([
    sql`select pg_advisory_xact_lock(71042311)`,
    sql`insert into run_trials(prompt_id,provider,model,temperature,trial_number,status,started_at)
 select ${j.promptId},${j.provider},${j.model},${j.temperature},${j.trial},'running',clock_timestamp()
 where not exists(select 1 from run_trials where provider='gemini' and started_at>clock_timestamp()-${geminiInterval}*interval '1 millisecond')
 on conflict(prompt_id,provider,model,trial_number) do update set status='running',started_at=clock_timestamp() where run_trials.status!='succeeded' returning id`,
  ]);
  return reserved.length === 0;
}

export async function record(result: TrialResult) {
  await saveTrials(process.env.DATABASE_URL!, [result]);
}
async function saveAnswer(
  job: Job,
  answer: string,
  attempts: number,
): Promise<{ done: true } | { error: string }> {
  if (!answer.trim()) return { error: "Empty answer" };
  const saved = await neonCache(process.env.DATABASE_URL!).set(job, answer);
  await record({ ...job, ...saved, attempts, cacheHit: false });
  return { done: true } as const;
}

export type Outcome =
  | { done: true }
  | { snapshotId: string }
  | { error: string }
  | { wait: number; retry: boolean };
export async function attempt(
  j: Job,
  n: number,
  send = fetch,
): Promise<Outcome> {
  const sql = database();
  const [trial] =
    await sql`select status,snapshot_id from run_trials where prompt_id=${j.promptId} and provider=${j.provider} and model=${j.model} and trial_number=${j.trial}`;
  if (trial?.status === "succeeded") return { done: true };
  if (trial?.snapshot_id) return { snapshotId: trial.snapshot_id };
  const cached = await neonCache(process.env.DATABASE_URL!).get(j);
  if (cached) {
    await record({ ...j, ...cached, cacheHit: true, attempts: 0 });
    return { done: true };
  }
  if (isBrightDataProvider(j.provider)) {
    const key = process.env.BRIGHTDATA_API_KEY;
    const datasetId = brightDataDataset(j.provider);
    if (!key || !datasetId)
      return { error: "Missing Bright Data configuration" };
    // Commit an exclusive reservation BEFORE the billable POST. If delivery is
    // ambiguous, never repeat it, even on step replay or manual audit retry.
    const [reserved] =
      await sql`insert into run_trials(prompt_id,provider,model,temperature,trial_number,status,started_at)
 values(${j.promptId},${j.provider},${j.model},${j.temperature},${j.trial},'running',now())
 on conflict(prompt_id,provider,model,trial_number) do update set status='running',started_at=now()
 where run_trials.snapshot_id is null and run_trials.started_at is null and run_trials.status!='succeeded' returning id`;
    if (!reserved)
      return {
        error:
          "Bright Data submission unconfirmed. Check the provider before resubmitting.",
      };
    let response;
    try {
      response = await submitBrightData({
        engine: j.provider,
        prompt: j.prompt,
        datasetId,
        key,
        signal: AbortSignal.timeout(90000),
        send,
      });
    } catch (e) {
      // Only an explicit rejection makes a new submission safe.
      if (
        e instanceof ProviderError &&
        [400, 401, 403, 422, 429].includes(e.status)
      ) {
        await sql`update run_trials set started_at=null where id=${reserved.id} and snapshot_id is null and status='running'`;
        if (e.status === 429 && n < 3) return { wait: 60000, retry: true };
        return { error: e.message };
      }
      return {
        error:
          "Bright Data submission unconfirmed. Check the provider before resubmitting.",
      };
    }
    if ("snapshotId" in response) return response;
    return saveAnswer(j, response.answer, n);
  }
  if (j.provider === "gemini" && (await geminiWait(j)))
    return { wait: geminiInterval, retry: false };
  const provider = adapters(process.env, send)[j.provider];
  if (!provider) return { error: "Missing provider" };
  let answer: string;
  try {
    answer = await request(provider, j, 45000);
  } catch (e) {
    const wait = retryDelay(e, n);
    if (wait !== undefined && n < 3) return { wait, retry: true };
    return {
      error: e instanceof ProviderError ? e.message : "Provider request failed",
    };
  }
  return saveAnswer(j, answer, n);
}

export async function checkpoint(j: Job, snapshotId: string) {
  const sql = database();
  const [row] =
    await sql`update run_trials set snapshot_id=${snapshotId},status='running',error_message=null
 where prompt_id=${j.promptId} and provider=${j.provider} and model=${j.model} and trial_number=${j.trial}
 and (snapshot_id is null or snapshot_id=${snapshotId}) and status!='succeeded' returning id`;
  if (!row) throw Error("Snapshot reservation changed");
}
export async function collect(j: Job, snapshotId: string, send = fetch) {
  const answer = await pollBrightData(
    snapshotId,
    process.env.BRIGHTDATA_API_KEY!,
    AbortSignal.timeout(30000),
    send,
  );
  return answer === null ? null : saveAnswer(j, answer, 1);
}
