import type {
  Job,
  RunConfig,
  RunnerOptions,
  TrialResult,
  Trials,
} from "../types";
import { isBrightDataProvider } from "./brightdata";
import { ProviderError, request, retryDelay } from "./retry";

export function jobsFor(config: RunConfig) {
  const { engines, prompts, trialsPerQuestion = 1 } = config;
  if (![1, 2, 3].includes(trialsPerQuestion))
    throw Error("Invalid trial count");
  if (
    !prompts.length ||
    prompts.length > 20 ||
    prompts.some((p) => !p.question.trim() || !p.id) ||
    new Set(prompts.map((p) => p.id)).size !== prompts.length
  )
    throw Error("Invalid prompts");
  if (
    !engines.length ||
    engines.some(
      (e) =>
        !e.model.trim() ||
        !e.provider.trim() ||
        !Number.isFinite(e.temperature),
    ) ||
    new Set(engines.map((e) => JSON.stringify([e.provider, e.model]))).size !==
      engines.length
  )
    throw Error("Invalid or duplicate engines");
  const jobs: Job[] = [];
  for (const prompt of prompts) {
    for (const engine of engines) {
      for (let n = 1; n <= trialsPerQuestion; n++) {
        jobs.push({
          ...engine,
          promptId: prompt.id,
          prompt: prompt.question,
          trial: n as Trials,
        });
      }
    }
  }
  return jobs;
}

export async function run(
  config: RunConfig,
  options: RunnerOptions,
): Promise<TrialResult[]> {
  const {
    cache,
    providers,
    concurrency = 5,
    retries = 3,
    timeoutMs = 30000,
    sleep = (ms) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
  } = options;
  if (
    ![concurrency, retries, timeoutMs].every(Number.isSafeInteger) ||
    concurrency < 1 ||
    retries < 0 ||
    timeoutMs < 1
  )
    throw Error("Invalid runner limits");
  const jobs = jobsFor(config).filter((job) => !options.skip?.(job));
  async function execute(job: Job): Promise<TrialResult> {
    let attempts = 0;
    try {
      const saved = !config.forceRefresh && (await cache.get(job));
      if (saved) return { ...job, ...saved, attempts, cacheHit: true };
      const provider = providers[job.provider];
      if (!Object.hasOwn(providers, job.provider) || !provider)
        return { ...job, attempts, error: "Missing provider" };
      while (true) {
        await options.beforeAttempt?.(job);
        attempts++;
        let answer: string;
        try {
          answer = await request(provider, job, timeoutMs);
        } catch (error) {
          const wait = retryDelay(error, attempts);
          if (
            isBrightDataProvider(job.provider) ||
            wait === undefined ||
            attempts > retries
          ) {
            return {
              ...job,
              attempts,
              error:
                error instanceof ProviderError
                  ? error.message
                  : "Request failed",
            };
          }
          await sleep(wait);
          continue;
        }
        if (!answer.trim()) return { ...job, attempts, error: "Empty answer" };
        return {
          ...job,
          ...(await cache.set(job, answer)),
          attempts,
          cacheHit: false,
        };
      }
    } catch {
      return { ...job, attempts, error: "Trial storage or execution failed" };
    }
  }

  const results: TrialResult[] = [];
  const shared = new Map<string, Promise<TrialResult>>();
  let cursor = 0;
  async function worker() {
    while (cursor < jobs.length) {
      const index = cursor++;
      const { promptId, ...key } = jobs[index];
      const identity = JSON.stringify(key);
      const pending = shared.get(identity) ?? execute(jobs[index]);
      shared.set(identity, pending);
      results[index] = { ...(await pending), promptId };
      await options.onResult?.(results[index]);
    }
  }
  const workers = await Promise.allSettled(
    Array.from({ length: Math.min(concurrency, jobs.length) }, worker),
  );
  for (const worker of workers)
    if (worker.status === "rejected") throw worker.reason;
  return results;
}
