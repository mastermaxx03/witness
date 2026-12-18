import type { DiscoveryResult, Engine, RunConfig } from "../types";
import { jobsFor } from "./index";

// Snapshot the edited draft so further review changes cannot alter an active audit.
export function confirm(draft: DiscoveryResult, engines: Engine[]): RunConfig {
  const config: RunConfig = {
    brand: { name: draft.name, domain: draft.domain },
    competitors: draft.competitors.filter((c) => c.selected),
    prompts: draft.prompts,
    trialsPerQuestion: draft.trialsPerQuestion,
    engines,
  };
  jobsFor(config);
  return structuredClone(config);
}
