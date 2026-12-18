import { Fragment, type ReactNode } from "react";
import type { Brand } from "@/lib/visibility/types";
import { sanitizeAnswerText } from "@/lib/visibility/dossier";
import { isOpaqueGoogleRedirect } from "@/lib/visibility/discovery/domains";
import { matcher } from "@/lib/visibility/scorer/mentions";

export interface HighlightOptions {
  brand: Brand;
  competitors: Brand[];
  showBrand: boolean;
  showCompetitors: boolean;
}

interface HighlightMatchers {
  options: HighlightOptions;
  tokenRegex: RegExp;
  brandRegex: RegExp;
}

function safeUrl(raw: string): string | null {
  try {
    const url = new URL(raw.startsWith("www.") ? "https://" + raw : raw);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return url.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function shortUrlLabel(href: string, raw: string): string {
  if (raw.length <= 58) return raw;
  if (isOpaqueGoogleRedirect(href)) return "google.com/… ↗";
  try {
    const parsed = new URL(href);
    const host = parsed.hostname.replace(/^www\./, "");
    const path = (parsed.pathname === "/" ? "" : parsed.pathname) + parsed.search;
    const compact = host + path;
    if (compact.length <= 54) return compact;
    return host + path.slice(0, Math.max(12, 50 - host.length)) + "…";
  } catch {
    return raw.slice(0, 54) + "…";
  }
}

function createMatchers(options: HighlightOptions): HighlightMatchers {
  const targets = [
    ...(options.showBrand ? [options.brand] : []),
    ...(options.showCompetitors ? options.competitors : []),
  ];
  const patterns = targets
    .map((b) => matcher(b).source)
    .sort((a, b) => b.length - a.length);

  const tokenRegex = patterns.length
    ? new RegExp(
        "(https?:\\/\\/[^\\s<>()]+|www\\.[^\\s<>()]+|\\b(?:[\\w-]+\\.)+[a-z]{2,}\\b(?:[/?#]\\S*)?|" +
          patterns.join("|") +
          ")",
        "giu",
      )
    : /(https?:\/\/[^\s<>()]+|www\.[^\s<>()]+)/giu;

  return {
    options,
    tokenRegex,
    brandRegex: matcher(options.brand),
  };
}

function HighlightText({
  text,
  matchers,
  insideLink = false,
}: {
  text: string;
  matchers: HighlightMatchers;
  insideLink?: boolean;
}) {
  const { options, tokenRegex, brandRegex } = matchers;
  const parts = text.split(tokenRegex);

  return (
    <>
      {parts.map((part, i) => {
        if (!part) return null;
        if (i % 2 === 0) return part;

        if (!insideLink && /^(?:https?:\/\/|www\.)/i.test(part)) {
          const trimmed = part.replace(/[.,;:!?)]+$/, "");
          const trailing = part.slice(trimmed.length);
          const href = safeUrl(trimmed);
          if (href) {
            const label = shortUrlLabel(href, trimmed);
            return (
              <Fragment key={i}>
                <a
                  href={href}
                  title={trimmed}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4 decoration-hairline hover:decoration-chalk break-all"
                >
                  {label}
                </a>
                {trailing}
              </Fragment>
            );
          }
        }

        if (
          part.includes(".") &&
          !(options.showBrand && brandRegex.test(part)) &&
          !(
            options.showCompetitors &&
            options.competitors.some(
              (c) => c.name.toLowerCase() === part.toLowerCase(),
            )
          )
        ) {
          return part;
        }

        const isTarget = options.showBrand && brandRegex.test(part);
        const isCompetitor =
          options.showCompetitors &&
          !isTarget &&
          options.competitors.some((c) => matcher(c).test(part));

        if (!isTarget && !isCompetitor) return part;

        return (
          <mark
            key={i}
            className={
              isTarget
                ? "text-acid bg-transparent"
                : "text-crimson bg-transparent"
            }
          >
            {part}
          </mark>
        );
      })}
    </>
  );
}

const INLINE_RE =
  /(`[^`\n]+`|!\[[^\]]*\]\([^)\s]+(?:\([^)]*\))?[^)\s]*\)|\[[^\]]+\]\([^)\s]+(?:\([^)]*\))?[^)\s]*\)|\*\*\*[\s\S]+?\*\*\*|___[\s\S]+?___|(?<!\*)\*\*(?!\s)[\s\S]+?(?<!\s)\*\*|(?<!_)__(?!\s)[\s\S]+?(?<!\s)__|(?<!\*)\*(?!\s)[^*\n]+?(?<!\s)\*|(?<![\p{L}\p{N}_])_(?!\s)[^_\n]+?(?<!\s)_(?![\p{L}\p{N}_])|~~[^~\n]+~~)/u;

function renderInline(
  text: string,
  matchers: HighlightMatchers,
  insideLink = false,
): ReactNode[] {
  const out: ReactNode[] = [];
  let rest = text;
  let k = 0;

  while (rest.length > 0) {
    const match = INLINE_RE.exec(rest);
    if (!match || match.index === undefined) {
      out.push(
        <HighlightText
          key={k++}
          text={rest}
          matchers={matchers}
          insideLink={insideLink}
        />,
      );
      break;
    }

    if (match.index > 0) {
      out.push(
        <HighlightText
          key={k++}
          text={rest.slice(0, match.index)}
          matchers={matchers}
          insideLink={insideLink}
        />,
      );
    }

    const token = match[0];
    if (token.startsWith("![")) {
      const sep = token.indexOf("](");
      const alt = token.slice(2, sep).trim();
      if (alt) {
        out.push(
          <HighlightText
            key={k++}
            text={alt}
            matchers={matchers}
            insideLink={insideLink}
          />,
        );
      }
    } else if (token.startsWith("`") && token.endsWith("`")) {
      out.push(
        <code
          key={k++}
          className="px-1.5 py-0.5 bg-surface border border-hairline font-mono text-[13px]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("[")) {
      const sep = token.indexOf("](");
      const label = token.slice(1, sep);
      const rawHref = token.slice(sep + 2, -1);
      const href = safeUrl(rawHref);
      if (href && !insideLink) {
        out.push(
          <a
            key={k++}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-4 decoration-hairline hover:decoration-chalk"
          >
            {renderInline(label, matchers, true)}
          </a>,
        );
      } else {
        out.push(...renderInline(label, matchers, insideLink));
      }
    } else if (
      (token.startsWith("***") && token.endsWith("***")) ||
      (token.startsWith("___") && token.endsWith("___"))
    ) {
      out.push(
        <strong key={k++} className="font-semibold text-chalk">
          <em>{renderInline(token.slice(3, -3), matchers, insideLink)}</em>
        </strong>,
      );
    } else if (
      (token.startsWith("**") && token.endsWith("**")) ||
      (token.startsWith("__") && token.endsWith("__"))
    ) {
      out.push(
        <strong key={k++} className="font-semibold text-chalk">
          {renderInline(token.slice(2, -2), matchers, insideLink)}
        </strong>,
      );
    } else if (
      (token.startsWith("*") && token.endsWith("*")) ||
      (token.startsWith("_") && token.endsWith("_"))
    ) {
      out.push(
        <em key={k++}>
          {renderInline(token.slice(1, -1), matchers, insideLink)}
        </em>,
      );
    } else if (token.startsWith("~~") && token.endsWith("~~")) {
      out.push(
        <del key={k++} className="text-ash">
          {renderInline(token.slice(2, -2), matchers, insideLink)}
        </del>,
      );
    } else {
      out.push(
        <HighlightText
          key={k++}
          text={token}
          matchers={matchers}
          insideLink={insideLink}
        />,
      );
    }

    rest = rest.slice(match.index + token.length);
  }

  return out;
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const cells = splitTableRow(line);
  return (
    cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c.trim()))
  );
}

function isListLine(line: string): {
  indent: number;
  ordered: boolean;
  text: string;
} | null {
  const match = line.match(/^(\s*)(?:(\d+)[.)]|[-*+])\s+(.*)$/);
  if (!match) return null;
  return {
    indent: match[1].length,
    ordered: Boolean(match[2]),
    text: match[3],
  };
}

function renderList(
  lines: string[],
  start: number,
  matchers: HighlightMatchers,
  keyPrefix: string,
): { node: ReactNode; next: number } {
  const first = isListLine(lines[start])!;
  const baseIndent = first.indent;
  const ordered = first.ordered;
  const items: Array<{ lines: string[]; children: ReactNode[] }> = [];
  let i = start;

  while (i < lines.length) {
    const raw = lines[i];
    if (!raw.trim()) {
      const nextLine = lines[i + 1];
      const nextItem = nextLine ? isListLine(nextLine) : null;
      if (
        nextItem &&
        nextItem.indent >= baseIndent &&
        (nextItem.indent > baseIndent || nextItem.ordered === ordered)
      ) {
        i++;
        continue;
      }
      break;
    }

    const parsed = isListLine(raw);
    if (parsed) {
      if (parsed.indent < baseIndent) break;
      if (parsed.indent > baseIndent && items.length > 0) {
        const nested = renderList(
          lines,
          i,
          matchers,
          `${keyPrefix}-${items.length}`,
        );
        items[items.length - 1].children.push(nested.node);
        i = nested.next;
        continue;
      }
      if (parsed.ordered !== ordered) break;
      items.push({ lines: [parsed.text], children: [] });
      i++;
      continue;
    }

    if (items.length > 0 && !/^(?:#{1,6}\s|```|>|\|)/.test(raw.trim())) {
      items[items.length - 1].lines.push(raw.trim());
      i++;
      continue;
    }

    break;
  }

  const Tag = ordered ? "ol" : "ul";
  const listClass = ordered
    ? "my-3.5 pl-6 list-decimal space-y-2 marker:font-mono marker:text-xs marker:text-ash"
    : "my-3.5 pl-5 list-disc space-y-2 marker:text-ash";

  return {
    next: i,
    node: (
      <Tag key={keyPrefix} className={listClass}>
        {items.map((item, idx) => (
          <li key={idx} className="pl-1 leading-[1.75]">
            <span>{renderInline(item.lines.join(" "), matchers)}</span>
            {item.children}
          </li>
        ))}
      </Tag>
    ),
  };
}

export function EvidenceMarkdown({
  content,
  options,
}: {
  content: string;
  options: HighlightOptions;
}) {
  const matchers = createMatchers(options);
  const lines = sanitizeAnswerText(content).split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push(
        <pre
          key={blocks.length}
          className="my-4 p-4 bg-surface border border-hairline font-mono text-[13px] leading-relaxed overflow-x-auto"
        >
          <code>{codeLines.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    const heading = trimmed.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2];
      const headingClass =
        level === 1
          ? "font-serif text-2xl sm:text-3xl tracking-tight text-chalk mt-6 mb-2.5 first:mt-0"
          : level === 2
            ? "font-serif text-xl sm:text-2xl tracking-tight text-chalk mt-6 mb-2 first:mt-0"
            : level === 3
              ? "font-serif text-xl tracking-tight text-chalk mt-5 mb-2 first:mt-0"
              : "font-mono text-xs uppercase tracking-widest text-ash mt-5 mb-2 first:mt-0";
      const Tag = `h${level}` as "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
      blocks.push(
        <Tag key={blocks.length} className={headingClass}>
          {renderInline(text, matchers)}
        </Tag>,
      );
      i++;
      continue;
    }

    if (/^(?:[-*_]\s*){3,}$/.test(trimmed)) {
      blocks.push(
        <hr key={blocks.length} className="my-6 border-t border-hairline" />,
      );
      i++;
      continue;
    }

    if (
      trimmed.startsWith("|") &&
      i + 1 < lines.length &&
      lines[i + 1].trim().startsWith("|") &&
      isTableSeparator(lines[i + 1])
    ) {
      const header = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      blocks.push(
        <div key={blocks.length} className="my-5 overflow-x-auto">
          <table className="w-full border-collapse text-left text-[14px]">
            <thead>
              <tr>
                {header.map((cell, ci) => (
                  <th
                    key={ci}
                    className="font-mono text-[11px] uppercase tracking-widest text-ash border-b border-hairline py-2 pr-4 font-normal"
                  >
                    {renderInline(cell, matchers)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => (
                <tr key={ri}>
                  {header.map((_, ci) => (
                    <td
                      key={ci}
                      className="border-b border-hairline py-2.5 pr-4 align-top leading-relaxed"
                    >
                      {renderInline(row[ci] ?? "", matchers)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push(
        <blockquote
          key={blocks.length}
          className="my-4 pl-4 border-l-2 border-hairline text-ash leading-[1.75]"
        >
          {renderInline(quoteLines.join(" "), matchers)}
        </blockquote>,
      );
      continue;
    }

    if (isListLine(raw)) {
      const list = renderList(lines, i, matchers, `list-${blocks.length}`);
      blocks.push(list.node);
      i = list.next;
      continue;
    }

    const paraLines: string[] = [];
    while (i < lines.length) {
      const line = lines[i];
      const t = line.trim();
      if (
        !t ||
        t.startsWith("```") ||
        /^(?:#{1,6}\s|[-*_]\s*[-*_]\s*[-*_]|>)/.test(t) ||
        isListLine(line) ||
        (t.startsWith("|") &&
          i + 1 < lines.length &&
          isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(t);
      i++;
    }

    blocks.push(
      <p
        key={blocks.length}
        className="my-3.5 first:mt-0 last:mb-0 leading-[1.75]"
      >
        {renderInline(paraLines.join(" "), matchers)}
      </p>,
    );
  }

  return <div className="evidence-md">{blocks}</div>;
}
