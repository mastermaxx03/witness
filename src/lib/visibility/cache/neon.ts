import { neon } from "@neondatabase/serverless";
import { createHash } from "node:crypto";
import type { AnswerCache, SavedAnswer } from "../types";

const hash = (prompt: string) =>
  createHash("sha256").update(prompt).digest("hex");

export function neonCache(url: string): AnswerCache {
  const sql = neon(url, { fetchOptions: { cache: "no-store" } });
  return {
    async get(k) {
      const rows = await sql`
        SELECT id, answer, created_at AS "createdAt" FROM answer_cache
        WHERE provider = ${k.provider} AND model = ${k.model}
          AND prompt_hash = ${hash(k.prompt)} AND prompt = ${k.prompt}
          AND temperature = ${k.temperature} AND trial_number = ${k.trial}
          AND created_at > now() - interval '168 hours'
        ORDER BY created_at DESC LIMIT 1`;
      return rows[0] as SavedAnswer | undefined;
    },
    async set(k, answer) {
      const rows = await sql`
        INSERT INTO answer_cache (provider, model, prompt_hash, prompt, temperature, trial_number, answer)
        VALUES (${k.provider}, ${k.model}, ${hash(k.prompt)}, ${k.prompt}, ${k.temperature}, ${k.trial}, ${answer})
        RETURNING id, answer, created_at AS "createdAt"`;
      return rows[0] as SavedAnswer;
    },
  };
}
