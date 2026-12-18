import { createHash } from "node:crypto";
import type { Provider } from "../types";

export function mockProvider(brands: string[]): Provider {
  return async ({ provider, model, prompt, temperature, trial }) => {
    const seed = JSON.stringify([provider, model, prompt, temperature, trial]);
    const sorted = brands
      .map((name) => ({
        name,
        value: createHash("sha256")
          .update(seed + name)
          .digest()[0],
      }))
      .filter((item) => item.value < 190)
      .sort((a, b) => a.value - b.value);
    return (
      sorted.map(({ name }, i) => `${i + 1}. ${name}`).join("\n") ||
      "No recommendations."
    );
  };
}
