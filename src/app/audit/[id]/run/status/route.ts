import { localPreview } from "../../review/actions";
import { launch, progress } from "@/lib/visibility/runner/store";
export const dynamic = "force-dynamic";
type Context = { params: { id: string } };
export async function GET(_: Request, { params }: Context) {
  if (!(await localPreview())) return new Response(null, { status: 403 });
  return Response.json(await progress(params.id), {
    headers: { "Cache-Control": "no-store" },
  });
}
export async function POST(req: Request, { params }: Context) {
  if (
    !(await localPreview()) ||
    req.headers.get("origin") !== "http://" + req.headers.get("host") ||
    req.headers.get("content-type") !== "application/json"
  )
    return new Response(null, { status: 403 });
  const { version, retry } = await req.json();
  await launch(params.id, version, retry === true);
  return GET(req, { params });
}
