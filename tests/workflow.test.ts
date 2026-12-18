import { beforeEach, expect, it, vi } from "vitest";
import type { Job } from "@/lib/visibility/types";
import { auditWorkflow } from "@/workflows/audit";
import * as steps from "@/lib/visibility/runner/durable";
import { sleep } from "workflow";

vi.mock("workflow", () => ({
  sleep: vi.fn(),
  getWorkflowMetadata: () => ({ workflowRunId: "owner" }),
}));
vi.mock("@/lib/visibility/runner/durable", () => ({
  claim: vi.fn(),
  attempt: vi.fn(),
  checkpoint: vi.fn(),
  collect: vi.fn(),
  record: vi.fn(),
  finalize: vi.fn(),
}));
const job: Job = {
  provider: "chatgpt",
  model: "test",
  temperature: 0,
  prompt: "Which?",
  promptId: "a",
  trial: 1,
};
const input = {
  id: "audit",
  version: "version",
  status: "review",
  previous: null,
};
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(steps.claim).mockResolvedValue({ lanes: [[job]], total: 1 });
});
it("checkpoints the returned snapshot before polling and never loops back to submission", async () => {
  vi.mocked(steps.attempt).mockResolvedValue({ snapshotId: "snap" });
  vi.mocked(steps.collect)
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ done: true });
  await auditWorkflow(input);
  expect(steps.attempt).toHaveBeenCalledTimes(1);
  expect(steps.checkpoint).toHaveBeenCalledWith(job, "snap");
  expect(steps.checkpoint).toHaveBeenCalledBefore(vi.mocked(steps.collect));
  expect(steps.collect).toHaveBeenCalledTimes(2);
  expect(sleep).toHaveBeenCalledTimes(2);
  expect(steps.finalize).toHaveBeenCalledWith("audit", "owner", 1);
});
it("does not resubmit even when poll retries have been exhausted", async () => {
  vi.mocked(steps.attempt).mockResolvedValue({ snapshotId: "snap" });
  vi.mocked(steps.collect).mockRejectedValue(Error("network unavailable"));
  await auditWorkflow(input);
  expect(steps.attempt).toHaveBeenCalledTimes(1);
  expect(steps.record).toHaveBeenCalledWith(
    expect.objectContaining({ promptId: "a", error: expect.any(String) }),
  );
  expect(steps.finalize).toHaveBeenCalledTimes(1);
});
it("does not execute an already claimed audit", async () => {
  vi.mocked(steps.claim).mockResolvedValue(null);
  await auditWorkflow(input);
  expect(steps.attempt).not.toHaveBeenCalled();
  expect(steps.finalize).not.toHaveBeenCalled();
});
it("uses durable waits for rate limits and only counts real attempts", async () => {
  const gemini = { ...job, provider: "gemini" };
  vi.mocked(steps.claim).mockResolvedValue({ lanes: [[gemini]], total: 1 });
  vi.mocked(steps.attempt)
    .mockResolvedValueOnce({ wait: 15000, retry: false })
    .mockResolvedValueOnce({ wait: 60000, retry: true })
    .mockResolvedValueOnce({ done: true });
  await auditWorkflow(input);
  expect(vi.mocked(steps.attempt).mock.calls.map(([, n]) => n)).toEqual([
    1, 1, 2,
  ]);
  expect(vi.mocked(sleep).mock.calls).toEqual([[15000], [60000]]);
});
