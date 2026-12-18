import type { Job, Provider } from "../types";

export class ProviderError extends Error {
  constructor(
    public status: number,
    public retryAfterMs = 0,
  ) {
    super(`Provider error ${status}`);
  }
}

export function retryDelay(error: unknown, attempt: number) {
  if (error instanceof ProviderError) {
    if (error.status !== 429 && (error.status < 500 || error.status >= 600))
      return;
  } else if (
    !(
      error instanceof TypeError ||
      (error instanceof Error && error.name === "TimeoutError")
    )
  ) {
    return;
  }
  const delay = 1000 * 2 ** (attempt - 1) + Math.floor(Math.random() * 250);
  return Math.max(
    delay,
    error instanceof ProviderError ? error.retryAfterMs : 0,
  );
}

export async function request(provider: Provider, job: Job, timeout: number) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const error = new DOMException("Request timeout", "TimeoutError");
      reject(error);
      controller.abort(error);
    }, timeout);
  });
  try {
    return await Promise.race([provider(job, controller.signal), deadline]);
  } finally {
    clearTimeout(timer);
  }
}
