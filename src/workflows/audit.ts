import { getWorkflowMetadata, sleep } from "workflow";
import type { Job } from "@/lib/visibility/types";
import type { Launch } from "@/lib/visibility/runner/durable";
import {
  claim,
  attempt,
  checkpoint,
  collect,
  record,
  finalize,
} from "@/lib/visibility/runner/durable";

async function begin(input: Launch, owner: string) {
  "use step";
  return claim(input, owner);
}
async function issue(job: Job, n: number) {
  "use step";
  return attempt(job, n);
}
async function remember(job: Job, snapshotId: string) {
  "use step";
  await checkpoint(job, snapshotId);
}
async function download(job: Job, snapshotId: string) {
  "use step";
  return collect(job, snapshotId);
}
async function fail(job: Job, error: string, attempts: number) {
  "use step";
  await record({ ...job, error, attempts });
}
async function finish(id: string, owner: string, total: number) {
  "use step";
  await finalize(id, owner, total);
}

async function processTrial(job: Job) {
  let n = 1;
  while (true) {
    const result = await issue(job, n);
    if ("done" in result) return;
    if ("error" in result) return fail(job, result.error, n);
    if ("wait" in result) {
      if (result.retry) n++;
      await sleep(result.wait);
      continue;
    }
    // The workflow has checkpointed the POST result. Retry only persistence
    // or GETs from here, and keep the same snapshot through manual retries.
    await remember(job, result.snapshotId);
    // Bound event usage on 60-trial, multi-engine audits.
    for (let i = 0; i < 18; i++) {
      await sleep(i === 0 ? 5000 : i < 4 ? 15000 : 45000);
      const response = await download(job, result.snapshotId);
      if (!response) continue;
      if ("error" in response) await fail(job, response.error, n);
      return;
    }
    return fail(job, "Snapshot still processing. Retry to resume.", n);
  }
}

export async function auditWorkflow(input: Launch) {
  "use workflow";
  const owner = getWorkflowMetadata().workflowRunId;
  const plan = await begin(input, owner);
  if (!plan) return;
  try {
    await Promise.allSettled(
      plan.lanes.map(async (lane) => {
        for (const job of lane) {
          try {
            await processTrial(job);
          } catch {
            await fail(job, "Could not finish trial. Retry to resume.", 1);
          }
        }
      }),
    );
  } finally {
    await finish(input.id, owner, plan.total);
  }
}
