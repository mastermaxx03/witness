import { it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import {
  database,
  readReview,
  writeReview,
} from "@/lib/visibility/review/store";

it.skipIf(process.env.WITNESS_TEST_REVIEW !== "1")(
  "round-trips review edits and rejects stale saves in Neon",
  async () => {
    const sql = database();
    const id = randomUUID();
    await sql`insert into runs(id,input_url,domain,status,brand_name,category,use_cases)
 values(${id},'https://example.com','example.com','review','Example','Project management','["Planning"]')`;
    try {
      const record = await readReview(id);
      if (!record) throw Error("Missing test record");
      const draft = {
        ...record.draft,
        manual: true,
        useCases: ["Roadmaps"],
        prompts: [
          { id: randomUUID(), question: "Which tools help with planning?" },
        ],
      };
      const saved = await writeReview(id, "", draft, false);
      expect(saved.version).toBeTruthy();
      const stale = await writeReview(id, "", draft, false);
      expect(stale.error).toBeTruthy();
      const final = await writeReview(id, saved.version!, draft, true);
      expect(final.version).toBeTruthy();
      const result = await readReview(id);
      expect(result?.confirmed).toBe(true);
      expect(result?.draft).toMatchObject({
        manual: true,
        useCases: ["Roadmaps"],
        generatedUses: ["Planning"],
        prompts: draft.prompts,
      });
    } finally {
      await sql`delete from runs where id=${id} and domain='example.com'`;
    }
  },
  30000,
);
