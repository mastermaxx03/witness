import { database } from "../review/store";
import { neonCache } from "../cache/neon";
import { saveTrials } from "./save-trials";
import type { RunConfig, TrialResult, Competitor, Provider } from "../types";
import { execute, identity, scores } from "./audit";
import { isBrightDataProvider } from "./brightdata";
import { adapters } from "./providers";
import { jobsFor } from "./index";

import { geo } from "../geo";
export async function snapshot(id: string) {
  if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) return null;
  return (await loadReports(id))[0] ?? null;
}
export async function recent() {
  return (await loadReports(null)).map(
    ({ id, config, rows, start, end, status }) => ({
      id,
      name: config.brand.name,
      domain: config.brand.domain,
      start,
      end,
      status,
      done: rows.length,
      total: jobsFor(config).length,
      score: geo(config, rows).value,
    }),
  );
}
async function loadReports(id: string | null) {
  const sql = database();
  const records = await sql`select r.*,
 (select json_agg(json_build_object('id',id,'question',question) order by position) from prompts where run_id=r.id) as prompts,
 (select json_agg(json_build_object('promptId',p.id,'prompt',p.question,'provider',t.provider,'model',t.model,'temperature',t.temperature,'trial',t.trial_number,'attempts',t.attempt_count)::jsonb ||
 case when t.status='succeeded' then json_build_object('answer',a.answer,'id',a.id,'cacheHit',t.cache_hit,'createdAt',a.created_at)::jsonb else json_build_object('error',t.error_message)::jsonb end order by p.position,t.provider,t.model,t.trial_number)
 from prompts p join run_trials t on t.prompt_id=p.id left join answer_cache a on a.id=t.answer_cache_id
 where p.run_id=r.id and t.status in ('succeeded','failed') ) as trials
 from runs r where confirmed_at is not null and
 (id=${id}::uuid or (${id}::uuid is null and status in ('running','completed','partial','failed')))
 order by coalesce(completed_at,confirmed_at) desc,id limit 10`;
  return records.map((r) => {
    const config: RunConfig = {
      brand: { name: r.brand_name, domain: r.domain, aliases: r.brand_aliases },
      competitors: r.competitors.filter((c: Competitor) => c.selected),
      prompts: r.prompts,
      engines: r.engines,
      trialsPerQuestion: r.trials_per_question,
    };
    const rows: TrialResult[] = r.trials ?? [];
    return {
      id: String(r.id),
      config,
      rows,
      workflowId: r.workflow_id as string | null,
      status: String(r.status),
      version: String(r.review_state.version),
      start: +new Date(r.confirmed_at),
      end: r.completed_at ? +new Date(r.completed_at) : null,
    };
  });
}
export async function progress(id: string) {
  const s = await snapshot(id);
  if (!s) return null;
  const { config, rows, status, start, end, version } = s;
  const total = jobsFor(config).length;
  const engines = config.engines.map((e) => {
    const trials = rows.filter(
      (t) => t.provider === e.provider && t.model === e.model,
    );
    const errors = trials.flatMap((t) => ("error" in t ? [t.error] : []));
    return {
      ...e,
      count: trials.length,
      failed: errors.length,
      error: errors[0],
      total: total / config.engines.length,
    };
  });
  return {
    status,
    start,
    end,
    version,
    engines,
    total,
    name: config.brand.name,
    domain: config.brand.domain,
    done: rows.length,
    results: end ? scores(config, rows) : null,
  };
}
export type Progress = NonNullable<Awaited<ReturnType<typeof progress>>>;

// Offline/CLI helper only. Bright Data must use the checkpointed workflow.
export async function launch(
  id: string,
  version: string,
  retry = false,
  providers: Record<string, Provider> = adapters(),
) {
  const s = await snapshot(id);
  if (
    !s ||
    s.version !== version ||
    !(retry ? ["failed", "partial"] : ["review"]).includes(s.status)
  )
    return false;
  const sql = database();
  if (s.config.engines.some((e) => isBrightDataProvider(e.provider)))
    throw Error("Use the audit workflow for Bright Data");
  const url = process.env.DATABASE_URL!;
  const [claimed] =
    await sql`update runs set status='running',completed_at=null,confirmed_at=now()
 where id=${id} and status=${s.status} and review_state->>'version'=${version} and confirmed_at is not null returning id`;
  if (!claimed) return false;
  try {
    const successful = new Set(
      s.rows.filter((t) => "answer" in t).map(identity),
    );
    await execute(
      s.config,
      {
        providers,
        cache: neonCache(url),
        retries: 2,
        timeoutMs: 45000,
        onResult: (t) => saveTrials(url, [t]),
      },
      successful,
    );
  } finally {
    await sql`update runs set completed_at=now(),status=(select case count(*) when 0 then 'failed' when ${jobsFor(s.config).length} then 'completed' else 'partial' end from run_trials t join prompts p on p.id=t.prompt_id where p.run_id=${id} and t.status='succeeded') where id=${id} and status='running'`;
  }
  return true;
}
