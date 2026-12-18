import { it, expect } from "vitest";
import { neon } from "@neondatabase/serverless";
import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";
import { discover } from "@/lib/visibility/discovery";
import { liveDependencies } from "@/lib/visibility/discovery/live";
import { beginRun } from "@/lib/visibility/discovery/store";

it.skipIf(process.env.WITNESS_SAVE_DISCOVERY !== "supabase.com")(
  "persists a live Supabase draft and verifies it from Neon",
  async () => {
    setDefaultAutoSelectFamilyAttemptTimeout(3000);
    const input = { url: "https://supabase.com", questionCount: 5 } as const;
    const sql = neon(process.env.DATABASE_URL!);
    const run = await beginRun(input);
    if (!run) throw Error("Missing database configuration");
    console.log("Run", run.id);
    try {
      const deps = liveDependencies();
      const search = deps.search;
      deps.search = async (q) => {
        const hits = await search(q);
        console.log(
          q,
          hits
            .map((h) => new URL(h.url))
            .filter((u) => u.pathname === "/" || u.hostname === "github.com")
            .map((u) => u.hostname + u.pathname),
        );
        return hits;
      };
      const result = await discover(input, deps, console.log);
      if (!result.prompts.length) throw Error("No questions");
      await run.save(result);
      const [row] =
        await sql`SELECT brand_name, category, status, competitors, use_cases
        FROM runs WHERE id=${run.id}`;
      const questions =
        await sql`SELECT id,question FROM prompts WHERE run_id=${run.id} ORDER BY position`;
      console.log(
        row.brand_name,
        row.category,
        row.status,
        result.competitors.map((c) => c.domain),
        questions.map((p) => p.question),
        result.warnings.length,
      );
      expect(row).toMatchObject({
        brand_name: result.name,
        category: result.category,
        status: "review",
        competitors: result.competitors,
        use_cases: result.useCases,
      });
      expect(questions).toEqual(
        result.prompts.map(({ id, question }) => ({ id, question })),
      );
      expect(questions).toHaveLength(5);
    } catch (e) {
      await run.fail();
      throw Error(
        e instanceof Error
          ? e.name + " during discovery or verification"
          : "Discovery failed",
      );
    }
  },
  120000,
);
