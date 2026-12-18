"use server";
import { headers } from "next/headers";
import { readReview, writeReview } from "@/lib/visibility/review/store";
import type { ReviewDraft } from "@/lib/visibility/types";
import { generateQuestions } from "@/lib/visibility/discovery";
import { liveDependencies } from "@/lib/visibility/discovery/live";
import { issue } from "@/lib/visibility/review/rules";

export async function localPreview() {
  return /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(
    headers().get("host") ?? "",
  );
}
export async function save(
  id: string,
  version: string,
  draft: ReviewDraft,
  final: boolean,
) {
  if (!(await localPreview())) return { error: "Local preview only." };
  try {
    return await writeReview(id, version, draft, final);
  } catch {
    return { error: "Could not save. Check your connection and retry." };
  }
}

export async function regenerate(id: string, draft: ReviewDraft) {
  if (!(await localPreview())) return { error: "Local preview only." };
  try {
    const current = await readReview(id);
    if (!current || current.draft.domain !== draft.domain)
      return { error: "Draft unavailable." };
    const error = issue(draft, current.options);
    if (error) return { error };
    const prompts = await generateQuestions(
      draft,
      draft.competitors,
      draft.prompts.length,
      liveDependencies().llm,
    );
    if (prompts.length !== draft.prompts.length)
      return {
        error:
          "Too few distinct unbranded questions. Your original list is unchanged.",
      };
    return { prompts };
  } catch {
    return { error: "Generation failed. Your questions are unchanged." };
  }
}
