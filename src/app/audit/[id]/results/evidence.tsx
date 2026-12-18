import { BrandIcon } from "@/components/brand-icon";
import { useState, useRef, useEffect } from "react";
import type { RunConfig, Engine, TrialResult } from "@/lib/visibility/types";
import { engineId, isAnswer } from "@/lib/visibility/dossier";
import { EvidenceMarkdown } from "./markdown";

export default function Evidence(props: {
  showCompetitors: boolean;
  config: RunConfig;
  rows: TrialResult[];
  index: number;
  engine: Engine;
  trial?: number;
  label: (e: Engine) => string;
  close: () => void;
}) {
  const {
    config: { brand, competitors, prompts, engines, trialsPerQuestion = 1 },
    label,
    rows,
  } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, go] = useState(props.index);
  const [engine, switchTo] = useState(props.engine);
  const [trial, pick] = useState(
    props.trial ??
      rows.find(
        (t) =>
          t.promptId === prompts[index].id &&
          engineId(t) === engineId(engine) &&
          isAnswer(t),
      )?.trial ??
      1,
  );
  const [target, toggle] = useState(true);
  const [others, show] = useState(props.showCompetitors);
  const [copy, message] = useState("Copy");
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const row = rows.find(
    (t) =>
      t.promptId === prompts[index].id &&
      engineId(t) === engineId(engine) &&
      t.trial === trial,
  );
  const answer = row && isAnswer(row) ? row.answer : "";
  useEffect(() => {
    message("Copy");
  }, [answer]);
  return (
    <dialog
      ref={dialog}
      className="evidence"
      aria-label="Response evidence"
      onCancel={props.close}
      onClick={(e) => {
        if (e.target === dialog.current) props.close();
      }}
    >
      <div className="p-5 sm:p-9 flex flex-col h-full">
        <div className="line cap">
          <span>
            Evidence / {index + 1} of {prompts.length}
          </span>
          <button onClick={props.close}>Close ×</button>
        </div>
        <div
          className="overflow-y-auto flex-1"
          key={index + engineId(engine) + trial}
        >
          <h2 className="mb-6">{prompts[index].question}</h2>
          <div className="segments">
            {engines.map((e) => (
              <button
                key={engineId(e)}
                aria-pressed={engineId(engine) === engineId(e)}
                onClick={() => switchTo(e)}
              >
                <BrandIcon engine={e.provider} size={14} />
                {label(e)}
              </button>
            ))}
          </div>
          <div className="line cap mt-5">
            <span>{engine.model}</span>
            <div>
              {Array.from({ length: trialsPerQuestion }, (_, i) => (
                <button
                  key={i}
                  className={
                    trial === i + 1 ? "underline text-chalk px-2" : "px-2"
                  }
                  onClick={() => pick(i + 1)}
                >
                  Trial {i + 1}
                </button>
              ))}
            </div>
          </div>
          <div className="sticky top-0 bg-obsidian flex flex-wrap gap-4 cap py-4 border-y border-hairline">
            <button
              aria-pressed={target}
              className={target ? "text-acid" : ""}
              onClick={() => toggle(!target)}
            >
              {target ? "■" : "□"} {brand.name}
            </button>
            <button
              aria-pressed={others}
              className={others ? "text-crimson" : ""}
              onClick={() => show(!others)}
            >
              {others ? "■" : "□"} Competitors
            </button>
            <button
              className="ml-auto"
              disabled={!answer}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(answer);
                  message("Copied");
                } catch {
                  message("Copy failed");
                }
              }}
            >
              {copy}
            </button>
          </div>
          <article className="font-sans text-[15px] py-6">
            {answer ? (
              <EvidenceMarkdown
                content={answer}
                options={{
                  brand,
                  competitors,
                  showBrand: target,
                  showCompetitors: others,
                }}
              />
            ) : (
              <span className="text-crimson">
                {row && "error" in row ? row.error : "Response unavailable"}
              </span>
            )}
          </article>
        </div>
        <div className="flex justify-between cap border-t border-hairline pt-5">
          <button disabled={!index} onClick={() => go(index - 1)}>
            ← Previous
          </button>
          <button
            disabled={index === prompts.length - 1}
            onClick={() => go(index + 1)}
          >
            Next →
          </button>
        </div>
      </div>
    </dialog>
  );
}
