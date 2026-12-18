import { expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { database } from "@/lib/visibility/review/store";
import {
  claim,
  attempt,
  checkpoint,
  collect,
  finalize,
  record,
} from "@/lib/visibility/runner/durable";
import { progress } from "@/lib/visibility/runner/store";
import type { Job } from "@/lib/visibility/types";

it.skipIf(process.env.WITNESS_TEST_WORKFLOW !== "1")(
  "resumes a Bright Data snapshot across failed downloads, redelivery and manual retry",
  async () => {
    const sql = database();
    const id = randomUUID();
    const version = randomUUID();
    const engine = {
      provider: "chatgpt",
      model: "fake-workflow",
      temperature: 0,
    };
    const job: Job = {
      ...engine,
      promptId: randomUUID(),
      prompt: id,
      trial: 1,
    };
    const send = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ snapshot_id: "fake-id" }, { status: 202 }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(null, { status: 202 }))
      .mockResolvedValueOnce(Response.json([{ answer_text: "Example" }]));
    await sql.transaction([
      sql`insert into runs(id,input_url,domain,status,brand_name,confirmed_at,engines,review_state) values(${id},'https://example.com','example.com','review','Example',now(),${JSON.stringify([engine])}::jsonb,${JSON.stringify({ version })}::jsonb)`,
      sql`insert into prompts(id,run_id,question,position) values(${job.promptId},${id},${id},0)`,
    ]);
    try {
      const input = { id, version, previous: null, status: "review" };
      const plans = await Promise.all([
        claim(input, "first"),
        claim(input, "duplicate"),
      ]);
      expect(plans.filter(Boolean)).toHaveLength(1);
      const owner = plans[0] ? "first" : "duplicate";
      expect(await attempt(job, 1, send)).toEqual({ snapshotId: "fake-id" });
      // Simulate the SDK replaying submission before the checkpoint gets written.
      expect(await attempt(job, 1, send)).toHaveProperty("error");
      await checkpoint(job, "fake-id");
      await checkpoint(job, "fake-id");
      await expect(collect(job, "fake-id", send)).rejects.toMatchObject({
        status: 503,
      });
      await record({ ...job, error: "failed poll", attempts: 1 });
      await finalize(id, owner, 1);
      expect((await progress(id))?.status).toBe("failed");
      expect(
        await claim({ ...input, previous: owner, status: "failed" }, "retry"),
      ).toBeTruthy();
      expect(await attempt(job, 1, send)).toEqual({ snapshotId: "fake-id" });
      expect(await collect(job, "fake-id", send)).toBeNull();
      expect(await collect(job, "fake-id", send)).toEqual({ done: true });
      expect(await attempt(job, 1, send)).toEqual({ done: true });
      await finalize(id, "retry", 1);
      expect((await progress(id))?.status).toBe("completed");
      expect(send.mock.calls.map(([, init]) => init.method)).toEqual([
        "POST",
        "GET",
        "GET",
        "GET",
      ]);
      for (const [url] of send.mock.calls.slice(1))
        expect(url).toContain("/snapshot/fake-id");
    } finally {
      await sql.transaction([
        sql`delete from runs where id=${id} and domain='example.com'`,
        sql`delete from answer_cache where prompt=${id} and model='fake-workflow'`,
      ]);
    }
  },
  90000,
);
