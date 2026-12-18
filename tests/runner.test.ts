import { expect, it, vi } from "vitest";
import { memoryCache } from "@/lib/visibility/cache/memory";
import { run } from "@/lib/visibility/runner";
import { ProviderError } from "@/lib/visibility/runner/retry";
import { mockProvider } from "@/lib/visibility/runner/mock-provider";
import type { RunConfig, Provider, CacheKey } from "@/lib/visibility/types";

const engine = { provider: "a", model: "m", temperature: 0.7 };
const key: CacheKey = { ...engine, prompt: "Q", trial: 1 };
const config: RunConfig = {
  engines: [engine],
  prompts: [{ id: "1", question: "Q" }],
  brand: { name: "Brand", domain: "brand.com" },
  competitors: [],
};
const options = (a: Provider) => ({
  providers: { a },
  cache: memoryCache(),
  sleep: vi.fn(async (_ms: number) => {}),
});

it("isolates all five cache dimensions and expires after seven days", async () => {
  let time = 0;
  const cache = memoryCache(() => time);
  await cache.set(key, "original");
  expect((await cache.get(key))?.answer).toBe("original");
  for (const change of [
    { provider: "b" },
    { model: "n" },
    { prompt: "q" },
    { temperature: 0 },
    { trial: 2 as const },
  ])
    expect(await cache.get({ ...key, ...change })).toBeUndefined();
  time = 7 * 86400000;
  expect(await cache.get(key)).toBeUndefined();
});

it("limits concurrency and preserves order across out-of-order results", async () => {
  let active = 0,
    peak = 0;
  const opts = options(async (job) => {
    peak = Math.max(peak, ++active);
    await new Promise((resolve) =>
      setTimeout(resolve, job.trial === 1 ? 5 : 1),
    );
    active--;
    return "result";
  });
  const result = await run(
    { ...config, trialsPerQuestion: 3 },
    { ...opts, concurrency: 2 },
  );
  expect(peak).toBe(2);
  expect(result.map((r) => r.trial)).toEqual([1, 2, 3]);
});

it("coalesces identical requests and supports fresh samples", async () => {
  const provider = vi.fn(async () => "yes");
  const opts = options(provider);
  const result = await run(
    { ...config, prompts: [...config.prompts, { id: "2", question: "Q" }] },
    opts,
  );
  expect(result.map((r) => r.promptId)).toEqual(["1", "2"]);
  expect(provider).toHaveBeenCalledTimes(1);
  await run({ ...config, forceRefresh: true }, opts);
  expect(provider).toHaveBeenCalledTimes(2);
});

it("honors retry-after and exponential backoff", async () => {
  const provider = vi
    .fn(async () => "OK")
    .mockRejectedValueOnce(new ProviderError(429, 5000))
    .mockRejectedValueOnce(new ProviderError(503))
    .mockRejectedValueOnce(new TypeError("network"));
  const opts = options(provider);
  expect(await run(config, opts)).toMatchObject([
    { attempts: 4, answer: "OK" },
  ]);
  const delays = opts.sleep.mock.calls.map(([delay]) =>
    Math.floor(delay / 1000),
  );
  expect(delays).toEqual([5, 2, 4]);
});

it.each([
  [401, 1],
  [400, 1],
  [500, 4],
  [429, 4],
])("handles HTTP %i without caching failure", async (status, attempts) => {
  const opts = options(async () => {
    throw new ProviderError(status);
  });
  expect(await run(config, opts)).toMatchObject([
    { attempts, error: expect.any(String) },
  ]);
  expect(await opts.cache.get(key)).toBeUndefined();
});

it("aborts stalled requests", async () => {
  vi.useFakeTimers();
  try {
    const opts = options(async () => new Promise<string>(() => {}));
    const result = run(config, { ...opts, retries: 0, timeoutMs: 10 });
    await vi.advanceTimersByTimeAsync(11);
    expect(await result).toMatchObject([
      { attempts: 1, error: "Request failed" },
    ]);
  } finally {
    vi.useRealTimers();
  }
});

it("rejects invalid limits, engines and trial counts", async () => {
  const opts = options(mockProvider(["One"]));
  await expect(run(config, { ...opts, concurrency: 0 })).rejects.toThrow();
  await expect(
    run({ ...config, engines: [engine, engine] }, opts),
  ).rejects.toThrow();
  await expect(
    run({ ...config, trialsPerQuestion: 4 as 3 }, opts),
  ).rejects.toThrow();
});

it("reproduces mock answers with a cold cache", async () => {
  const opts = () => options(mockProvider(["Firebase", "Supabase", "Neon"]));
  const sample = async () =>
    (await run({ ...config, trialsPerQuestion: 3 }, opts())).map(
      (r) => "answer" in r && r.answer,
    );
  expect(await sample()).toEqual(await sample());
});
