import { discover } from "@/lib/visibility/discovery";
import { websiteUrl } from "@/lib/visibility/discovery/domains";
import {
  liveDependencies,
  ServiceError,
} from "@/lib/visibility/discovery/live";
import { beginRun } from "@/lib/visibility/discovery/store";
import type { DiscoveryInput } from "@/lib/visibility/types";

export const runtime = "nodejs";
let active = false;
export async function POST(request: Request) {
  // Keep this free-tier preview local until the app has authentication.
  const origin = request.headers.get("origin");
  if (
    !origin ||
    !["localhost", "127.0.0.1", "[::1]"].includes(
      new URL(request.url).hostname,
    ) ||
    !/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin) ||
    new URL(origin).host !== request.headers.get("host") ||
    request.headers.get("content-type") !== "application/json"
  )
    return new Response("Local preview only", { status: 403 });
  if (active) return new Response("Discovery already running", { status: 429 });
  let input: DiscoveryInput;
  try {
    const {
      url,
      questionCount = 10,
      trialsPerQuestion = 1,
    } = await request.json();
    if (
      typeof url !== "string" ||
      url.length > 2048 ||
      ![5, 10, 20].includes(questionCount) ||
      ![1, 2, 3].includes(trialsPerQuestion)
    )
      throw Error();
    input = { url: websiteUrl(url).origin, questionCount, trialsPerQuestion };
  } catch {
    return new Response("Invalid audit settings", { status: 400 });
  }

  active = true;
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: unknown) => {
        if (controller.desiredSize !== null)
          controller.enqueue(
            new TextEncoder().encode(JSON.stringify(event) + "\n"),
          );
      };
      let run: Awaited<ReturnType<typeof beginRun>> = null;
      let stage = "Opening case file";
      function report(message: string) {
        stage = message;
        send({ stage });
      }
      try {
        const deps = liveDependencies();
        report(stage);
        run = await beginRun(input);
        const draft = await discover(input, deps, report);
        if (!draft.prompts.length)
          throw new ServiceError(
            "No usable questions. Try a more specific product URL.",
          );
        if (run) {
          report("Saving draft");
          await run.save(draft);
        }
        send({ draft, runId: run?.id ?? null });
      } catch (e) {
        await run?.fail().catch(() => {});
        send({
          error:
            e instanceof ServiceError
              ? e.message
              : "Discovery failed at: " +
                stage +
                ". Check the site and service configuration.",
        });
      } finally {
        active = false;
        if (controller.desiredSize !== null) controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "no-store",
    },
  });
}
