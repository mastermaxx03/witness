import { it, expect, vi, afterEach } from "vitest";
import { memoryCache } from "@/lib/visibility/cache/memory";
import { execute, scores, identity } from "@/lib/visibility/runner/audit";
import { askBrightData, submitBrightData } from "@/lib/visibility/runner/brightdata";
import { adapters } from "@/lib/visibility/runner/providers";
import { ProviderError } from "@/lib/visibility/runner/retry";
import { scope } from "@/lib/visibility/review/rules";
import type { TrialResult } from "@/lib/visibility/types";
const config = {
  brand: { name: "Supabase", domain: "supabase.com" },
  competitors: [],
  prompts: ["a", "b", "c", "d", "e"].map((id) => ({ id, question: id })),
  engines: ["gemini", "serper"].map((provider) => ({
    provider,
    model: "test",
    temperature: 0,
  })),
};
afterEach(() => vi.useRealTimers());
it("paces Gemini retries, lets three searches overlap, and separates metrics", async () => {
  vi.useFakeTimers();
  const starts: number[] = [];
  const rows: TrialResult[] = [];
  let active = 0,
    peak = 0;
  const pending = execute(config, {
    cache: memoryCache(),
    providers: {
      gemini: async () => {
        starts.push(Date.now());
        if (starts.length === 1) throw new ProviderError(429, 20000);
        return "### 2. Supabase";
      },
      serper: async () => {
        peak = Math.max(peak, ++active);
        await new Promise((r) => setTimeout(r, 100));
        active--;
        return "1. Other https://supabase.com/";
      },
    },
    onResult: async (t) => {
      rows.push(t);
    },
  });
  await vi.advanceTimersByTimeAsync(500);
  expect(peak).toBe(3);
  expect(rows).toHaveLength(5);
  await vi.runAllTimersAsync();
  await pending;
  expect(starts.map((t) => t - starts[0])).toEqual([
    0, 20000, 35000, 50000, 65000, 80000,
  ]);
  const result = scores(config, rows);
  expect(result.ai?.overall.target).toMatchObject({
    mentionRate: 100,
    averageRank: 2,
  });
  expect(result.search?.overall.target.mentions).toBe(0);
  expect(scope(5, 2, 1, true)).toEqual({ total: 10, duration: "1 min 8 sec" });
});
it("skips previously persisted successes even without cache entries", async () => {
  const provider = vi.fn(async () => "ok");
  const done = new Set([
    identity({ ...config.engines[1], promptId: "a", prompt: "a", trial: 1 }),
  ]);
  await execute(
    { ...config, engines: [config.engines[1]] },
    { providers: { serper: provider }, cache: memoryCache() },
    done,
  );
  expect(provider).toHaveBeenCalledTimes(4);
});
it("parses live response formats without exposing prompt metadata or hidden reasoning", async () => {
  const send = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        candidates: [
          {
            content: {
              parts: [{ thought: true, text: "secret" }, { text: "ok" }],
            },
          },
        ],
      }),
    )
    .mockResolvedValueOnce(
      Response.json({
        organic: [
          { position: 4, title: "Example", link: "https://example.com" },
        ],
      }),
    )
    .mockResolvedValueOnce(
      Response.json({ choices: [{ message: { content: "answer" } }] }),
    )
    .mockResolvedValueOnce(
      Response.json(
        { error: { details: [{ retryDelay: "32s" }] } },
        { status: 429 },
      ),
    );
  const api = adapters(
    { ...process.env, LLM_BASE_URL: "https://example.com/v1/" },
    send,
  );
  const job = { ...config.engines[0], prompt: "question", trial: 1 as const };
  const signal = new AbortController().signal;
  expect(await api.gemini(job, signal)).toBe("ok");
  expect(await api.serper(job, signal)).toBe("4. Example https://example.com/");
  expect(await api.groq(job, signal)).toBe("answer");
  expect(send.mock.calls[2][0]).toBe("https://example.com/v1/chat/completions");
  expect(JSON.parse(send.mock.calls[0][1].body).contents).toEqual([
    { parts: [{ text: "question" }] },
  ]);
  await expect(api.gemini(job, signal)).rejects.toMatchObject({
    status: 429,
    retryAfterMs: 32000,
  });
});

it("waits for active search workers before finalizing after a storage failure", async () => {
  const saved: string[] = [];
  await expect(
    execute(
      { ...config, engines: [config.engines[1]] },
      {
        cache: memoryCache(),
        providers: { serper: async () => "ok" },
        onResult: async (row) => {
          if (row.prompt === "a") throw Error("write failed");
          await new Promise((r) => setTimeout(r, 5));
          saved.push(row.prompt);
        },
      },
    ),
  ).rejects.toThrow("write failed");
  expect(saved.sort()).toEqual(["b", "c", "d", "e"]);
});
it("parses Bright Data ChatGPT sync answers, polls 202 snapshots, and deduplicates citations", async () => {
  const send = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json([
        {
          answer_text_markdown: "Try **Supabase** first.",
          citations: [{ url: "https://supabase.com/docs?utm=1" }],
          search_sources: [{ url: "https://supabase.com/docs/" }],
        },
      ]),
    )
    .mockResolvedValueOnce(
      Response.json({ snapshot_id: "snap_123" }, { status: 202 }),
    )
    .mockResolvedValueOnce(
      Response.json({ status: "running" }, { status: 202 }),
    )
    .mockResolvedValueOnce(
      Response.json([{ answer_text: "Perplexity cites Greptile." }]),
    );

  const chatgpt = await askBrightData({
    engine: "chatgpt",
    prompt: "Best database?",
    key: "bd-key",
    datasetId: "gd_chat",
    signal: new AbortController().signal,
    send: send as unknown as typeof fetch,
    sleep: async () => {},
  });
  expect(chatgpt).toBe(
    "Try **Supabase** first.\n\n### Sources\n- https://supabase.com/docs?utm=1",
  );
  expect(JSON.parse(send.mock.calls[0][1].body)).toEqual([
    {
      url: "https://chatgpt.com/",
      prompt: "Best database?",
      country: "US",
      web_search: true,
    },
  ]);

  const perplexity = await askBrightData({
    engine: "perplexity",
    prompt: "Best PR reviewer?",
    key: "bd-key",
    datasetId: "gd_perp",
    signal: new AbortController().signal,
    send: send as unknown as typeof fetch,
    sleep: async () => {},
  });
  expect(perplexity).toBe("Perplexity cites Greptile.");
});
it("normalizes escaped numbered lists and strips AI Overviews base64 images and highlight tags", async () => {
  const send = vi.fn().mockResolvedValueOnce(
    Response.json([
      {
        answer_text_markdown:
          "1\\. **Bugsee** captures \\[Highlight start\\] network logs \\[Highlight end\\]. ![](data:image/png;base64,AAAA)",
      },
    ]),
  );
  const answer = await askBrightData({
    engine: "ai-overviews",
    prompt: "Best mobile debugging tool?",
    key: "bd-key",
    datasetId: "gd_aio",
    signal: new AbortController().signal,
    send: send as unknown as typeof fetch,
  });
  expect(answer).toBe("1. **Bugsee** captures network logs.");
});
it("resolves Serper Google redirect links using displayedLink breadcrumbs", async () => {
  const send = vi.fn().mockResolvedValueOnce(
    Response.json({
      organic: [
        {
          position: 1,
          title: "Crash Reporting - Bugsee",
          link: "https://www.google.com/url?opi=89978449&q=CAESXwHEIkXXVwAAiT4DQ",
          displayedLink: "https://bugsee.com › crash-reporting",
        },
        {
          position: 2,
          title: "Thread",
          link: "https://www.google.com/url?opi=89978449&q=CAESnwEBxCJF",
          displayedLink: "https://www.reddit.com › mobiledev › ...",
        },
      ],
    }),
  );
  const api = adapters(process.env, send);
  const result = await api.serper(
    { provider: "serper", model: "google-search", temperature: 0, prompt: "q", trial: 1 },
    new AbortController().signal,
  );
  expect(result).toBe(
    "1. Crash Reporting - Bugsee https://bugsee.com/crash-reporting\n2. Thread https://www.reddit.com/mobiledev",
  );
});

it("keeps an issued snapshot even if the HTTP status suggests retrying",async()=>{
 const send=vi.fn().mockResolvedValue(Response.json({snapshot_id:"existing"},{status:429}))
 const result=await submitBrightData({engine:"chatgpt",prompt:"test",key:"fake",datasetId:"test",signal:new AbortController().signal,send})
 expect(result).toEqual({snapshotId:"existing"})
 expect(send).toHaveBeenCalledTimes(1)
})
