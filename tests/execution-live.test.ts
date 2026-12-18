import { it, expect, vi } from "vitest";
import { randomUUID } from "node:crypto";
import {
  database,
  readReview,
  writeReview,
} from "@/lib/visibility/review/store";
import { launch, progress } from "@/lib/visibility/runner/store";
it.skipIf(process.env.WITNESS_TEST_EXECUTION !== "1")(
  "claims a draft once and retries only its failed trial in Neon",
  async () => {
    const id = randomUUID(),
      sql = database();
    await sql`insert into runs(id,input_url,domain,status,brand_name,category,use_cases) values(${id},'https://example.com','example.com','review','Example','Tools','["Planning"]')`;
    try {
      const record = await readReview(id);
      const prompts = ["A", "B"].map((x) => ({
        id: randomUUID(),
        question: id + x,
      }));
      const saved = await writeReview(
        id,
        "",
        { ...record!.draft, providers: ["serper"], prompts },
        true,
      );
      const serper = vi.fn(async ({ prompt }: { prompt: string }) =>
        prompt.endsWith("A") ? "Example" : "",
      );
      const start = () => launch(id, saved.version!, false, { serper });
      expect((await Promise.all([start(), start()])).sort()).toEqual([
        false,
        true,
      ]);
      expect(serper).toHaveBeenCalledTimes(2);
      expect(await progress(id)).toMatchObject({
        status: "partial",
        results: {
          ai: null,
          search: { overall: { successful: 1, failed: 1 } },
        },
      });
      serper.mockResolvedValue("Example");
      expect(await launch(id, saved.version!, true, { serper })).toBe(true);
      expect(serper).toHaveBeenCalledTimes(3);
      expect(await progress(id)).toMatchObject({
        status: "completed",
        done: 2,
      });
    } finally {
      await sql`delete from runs where id=${id} and domain='example.com'`;
      await sql`delete from answer_cache where prompt in (${id + "A"},${id + "B"}) and provider='serper'`;
    }
  },
  60000,
);
