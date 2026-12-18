import { validAuditPost } from "@/lib/audit-access";
import { start } from "workflow/api";
import { auditWorkflow } from "@/workflows/audit";
import { auditAccess } from "../../review/actions";
import { snapshot, progress } from "@/lib/visibility/runner/store";
export const dynamic = "force-dynamic";
type Context = { params: { id: string } };
export async function GET(_: Request, { params }: Context) {
  if (!(await auditAccess())) return new Response(null, { status: 403 });
  return Response.json(await progress(params.id), {
    headers: { "Cache-Control": "no-store" },
  });
}
export async function POST(req: Request, { params }: Context) {
  if (!validAuditPost(req.headers)) return new Response(null, { status: 403 });
  const { version, retry } = await req.json();
  const run = await snapshot(params.id);
  if (!run || !version || run.version !== version)
    return new Response(null, { status: 409 });
  if (
    retry === true
      ? ["partial", "failed"].includes(run.status)
      : run.status === "review"
  ) {
    await start(auditWorkflow, [
      { id: params.id, version, previous: run.workflowId, status: run.status },
    ]);
    return Response.json({ queued: true, version }, { status: 202 });
  }
  return GET(req, { params });
}
