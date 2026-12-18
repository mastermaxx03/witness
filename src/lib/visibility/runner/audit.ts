import type { RunConfig, RunnerOptions, TrialResult, Job } from "../types";
import { run } from "./index";
import { score } from "../scorer";
import { geminiInterval } from "../review/rules";
import { isBrightDataProvider } from "./brightdata";

export function pacer(ms: number) {
  let next = 0;
  return async () => {
    const now = Date.now();
    const wait = Math.max(0, next - now);
    next = now + wait + ms;
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
  };
}
const pace = pacer(geminiInterval);
export const identity = (j: Job) =>
  JSON.stringify([j.promptId, j.provider, j.model, j.trial]);
export async function execute(
  config: RunConfig,
  options: RunnerOptions,
  done = new Set<string>(),
) {
  const tasks = config.engines.map((engine) =>
    run(
      { ...config, engines: [engine] },
      {
        ...options,
        concurrency:
          engine.provider === "serper"
            ? 3
            : isBrightDataProvider(engine.provider)
              ? 5
              : 1,
        timeoutMs: isBrightDataProvider(engine.provider)
          ? Math.max(options.timeoutMs ?? 0, 360_000)
          : options.timeoutMs,
        beforeAttempt: engine.provider === "gemini" ? pace : undefined,
        skip: (job) => done.has(identity(job)),
      },
    ),
  );
  const results = await Promise.allSettled(tasks);
  for (const r of results) if (r.status === "rejected") throw r.reason;
}
export function scores(config: RunConfig, rows: TrialResult[]) {
  function group(search: boolean) {
    const engines = config.engines.filter(
      (e) => (e.provider === "serper") === search,
    );
    return engines.length
      ? score(
          { ...config, engines },
          rows.filter((e) => (e.provider === "serper") === search),
        )
      : null;
  }
  return { ai: group(false), search: group(true) };
}
