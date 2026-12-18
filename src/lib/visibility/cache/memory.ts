import { randomUUID } from "node:crypto";
import type { AnswerCache, CacheKey, SavedAnswer } from "../types";

function identity(key: CacheKey) {
  return JSON.stringify([
    key.provider,
    key.model,
    key.prompt,
    key.temperature,
    key.trial,
  ]);
}

export function memoryCache(now = Date.now): AnswerCache {
  const entries = new Map<string, SavedAnswer>();
  return {
    async get(key) {
      const row = entries.get(identity(key));
      if (row && now() - row.createdAt.getTime() < 7 * 86400000) return row;
    },
    async set(key, answer) {
      const row = { id: randomUUID(), answer, createdAt: new Date(now()) };
      entries.set(identity(key), row);
      return row;
    },
  };
}
