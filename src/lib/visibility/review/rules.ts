import type { ReviewDraft, EngineOption } from "../types";

export const geminiInterval = 15000;
export function scope(
  questions: number,
  witnesses: number,
  trials: number,
  gemini = false,
) {
  const total = questions * witnesses * trials;
  const seconds = Math.max(
    Math.round((total * 45) / 40),
    gemini ? ((questions * trials - 1) * geminiInterval) / 1000 + 8 : 0,
  );
  return {
    total,
    duration:
      seconds < 60
        ? seconds + " sec"
        : Math.floor(seconds / 60) +
          " min" +
          (seconds % 60 ? " " + (seconds % 60) + " sec" : ""),
  };
}
export function normalized(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[?.!]+$/, "");
}
export function issue(d: ReviewDraft, options: EngineOption[]) {
  const duplicate = (values: string[]) =>
    new Set(values.map(normalized)).size !== values.length;
  if (!d.name.trim() || !d.category.trim())
    return "Enter a product name and category.";
  if (
    !d.useCases.length ||
    d.useCases.some((u) => !u.trim()) ||
    duplicate(d.useCases)
  )
    return "Include at least one use case and remove duplicates.";
  if (
    d.competitors.some(
      (c) =>
        !c.name.trim() ||
        typeof c.selected !== "boolean" ||
        normalized(c.name) === normalized(d.name) ||
        c.domain === d.domain,
    ) ||
    duplicate(d.competitors.map((c) => c.name)) ||
    duplicate(d.competitors.map((c) => c.repository || c.domain))
  )
    return "Check for duplicate competitors or the target product.";
  if (
    d.prompts.length < 1 ||
    d.prompts.length > 20 ||
    d.prompts.some((p) => !normalized(p.question) || !p.id) ||
    duplicate(d.prompts.map((p) => p.question)) ||
    duplicate(d.prompts.map((p) => p.id))
  )
    return "Keep 1–20 distinct, nonempty questions.";
  if (![1, 2, 3].includes(d.trialsPerQuestion)) return "Choose 1–3 runs.";
  if (
    !d.providers.length ||
    duplicate(d.providers) ||
    d.providers.some(
      (p) => !options.some((o) => o.provider === p && o.available),
    )
  )
    return "Select at least one configured engine.";
}
