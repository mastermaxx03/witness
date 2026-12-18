import type { Brand } from "../types";

export function visibleText(text: string) {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(
      /(?:https?:\/\/|www\.)[^\s<>]+|[\w.+-]+@[\w.-]+|\b(?:[\w-]+\.)+[a-z]{2,}\b(?:[/?#]\S*)?/gi,
      " ",
    )
    .replace(/\*\*|__|`/g, "");
}

export function matcher(brand: Brand) {
  const names = [brand.name, ...(brand.aliases ?? [])]
    .map((name) => name.trim())
    .filter(Boolean);
  if (!names.length) throw Error("Missing brand name");
  const escaped = names.map((name) =>
    name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  );
  return new RegExp(
    "(?<![\\p{L}\\p{N}_])(?:" + escaped.join("|") + ")(?![\\p{L}\\p{N}_])",
    "iu",
  );
}
