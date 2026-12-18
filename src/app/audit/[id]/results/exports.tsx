import { useRef } from "react";
import { score } from "@/lib/visibility/scorer";
import { organic } from "@/lib/visibility/dossier";
import { geo, nextSteps, displayGeo } from "@/lib/visibility/geo";
import type { RunConfig, TrialResult } from "@/lib/visibility/types";

export default function Exports({
  config,
  rows,
  completed,
}: {
  config: RunConfig;
  rows: TrialResult[];
  completed?: number;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  function download(format: "json" | "md") {
    const { brand } = config;
    const date = completed ? new Date(completed).toISOString() : "";
    const file = exportReport(format, config, rows, date);
    const url = URL.createObjectURL(
      new Blob([file], {
        type:
          format === "json"
            ? "application/json"
            : "text/markdown;charset=utf-8",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download =
      "witness-" + brand.domain + "-" + date.slice(0, 10) + "." + format;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    menu.current!.open = false;
  }
  return (
    <details
      className="relative cap"
      ref={menu}
      onKeyDown={(e) => {
        if (e.key === "Escape") menu.current!.open = false;
      }}
    >
      <summary className="cursor-pointer list-none text-chalk border border-hairline px-4 py-2">
        ↓ Export
      </summary>
      <div className="absolute right-0 z-30 bg-obsidian border border-hairline w-48 grid text-left">
        <button
          className="p-3 text-left"
          onClick={() => {
            menu.current!.open = false;
            window.print();
          }}
        >
          Archival Print / PDF
        </button>
        <button className="p-3 text-left" onClick={() => download("md")}>
          Markdown
        </button>
        <button className="p-3 text-left" onClick={() => download("json")}>
          JSON
        </button>
      </div>
    </details>
  );
}

export function exportReport(
  format: "md" | "json",
  config: RunConfig,
  rows: TrialResult[],
  date: string,
) {
  const { brand } = config;
  const result = geo(config, rows);
  const steps = nextSteps(config, rows, result.answers);

  const search = organic(rows, brand);
  const ai = score(
    {
      ...config,
      engines: config.engines.filter((e) => e.provider !== "serper"),
    },
    rows.filter((r) => r.provider !== "serper"),
  );
  return format === "json"
    ? JSON.stringify(
        {
          completed: date,
          config,
          geo: result,
          ai,
          search: {
            ...search,
            matches: search.matches.map(({ answer, ...match }) => ({
              ...match,
              promptId: answer.promptId,
              trial: answer.trial,
            })),
          },
          nextSteps: steps,
          rows,
        },
        null,
        2,
      )
    : [
        "# WITNESS / " + brand.name,
        date,
        "## GEO score — " +
          displayGeo(result.value) +
          (result.value === null ? "" : " / 100"),
        "Successful unbranded AI answers only.",
        ...result.answers.map(
          (a) =>
            "- " +
            a.question +
            " — " +
            a.model +
            " · trial " +
            a.trial +
            " · " +
            a.points +
            " points",
        ),
        "## AI visibility",
        ...[ai.overall.target, ...ai.overall.competitors].map(
          (c) =>
            "- " +
            c.brand.name +
            " — " +
            c.mentions +
            " of " +
            ai.overall.successful +
            " answers · average rank " +
            (c.averageRank ?? "—"),
        ),
        "## Google top 10",
        search.total +
          " searches · " +
          search.owned +
          " with owned results · " +
          search.third +
          " with third-party mentions",
        ...search.matches.map(
          (m) => "- #" + m.position + " " + m.label + " — " + m.href,
        ),
        "## Next steps",
        ...steps.flatMap((s) => [
          "### " + s.title,
          s.action,
          ...s.evidence.map(
            (e) => "- " + e.question + " — " + e.detail + " " + (e.href ?? ""),
          ),
        ]),
        "## Evidence",
        ...rows.flatMap((r) => [
          "### " + r.prompt,
          r.provider + " / " + r.model + " · trial " + r.trial,
          ("answer" in r ? r.answer : r.error)
            .split("\n")
            .map((line) => "    " + line)
            .join("\n"),
        ]),
      ].join("\n\n");
}
