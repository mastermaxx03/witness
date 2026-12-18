"use client";
import { BrandIcon } from "@/components/brand-icon";
import { useState, useEffect } from "react";
import { useTheme } from "next-themes";
import { Contrast, Pause, Play } from "lucide-react";

export function ThemeSwitch() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <button
      type="button"
      aria-label="Toggle Archival Print light mode"
      onClick={() => setTheme(resolvedTheme === "light" ? "dark" : "light")}
      className="inline-flex items-center justify-center gap-2 font-mono text-[13px] uppercase tracking-[.12em] text-ash hover:text-chalk min-h-10 min-w-8"
    >
      <Contrast size={16} strokeWidth={1.5} className="dark:rotate-180" />
      <span className="hidden sm:inline">
        <span className="hidden dark:inline">Archival Print</span>
        <span className="dark:hidden">Film Negative</span>
      </span>
    </button>
  );
}

const frames = [
  ["ChatGPT", "You’re #1.", "text-chalk"],
  ["Claude", "It picks your rival.", "text-crimson"],
  ["Perplexity", "It cites a 2023 Reddit thread.", "text-acid"],
  ["Gemini", "You aren’t even in the room.", "text-crimson"],
];

export function Reel() {
  const [frame, setFrame] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPaused(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  const stopped = paused || hover;
  return (
    <div className="w-full max-w-5xl">
      <h1
        className="font-serif text-[clamp(36px,7.5vw,78px)] leading-[1.08] tracking-[-0.02em]"
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
      >
        <span className="block">
          Ask{" "}
          <span className="gate mx-1 border border-hairline bg-surface font-mono text-[.54em] font-medium leading-[1.15] tracking-[-.02em] px-3 py-1 sm:px-4">
            {frames.map(([name], i) => (
              <span key={name} aria-hidden={frame !== i}>
                {name}
              </span>
            ))}
          </span>{" "}
          <span className="max-sm:block">for your category.</span>
        </span>
        <span className="gate mt-2 sm:mt-3 italic pb-[.1em] text-[clamp(27px,8.1vw,78px)]">
          {frames.map(([name, verdict, color], i) => (
            <span key={name} className={color} aria-hidden={frame !== i}>
              {verdict}
            </span>
          ))}
        </span>
      </h1>
      <div className="mt-8 sm:mt-10 flex flex-col items-center gap-1.5 font-mono text-[11px] tracking-[.16em]">
        <div className="flex items-center gap-3">
          <span>
            <BrandIcon engine={frames[frame][0]} size={16} />
            WITNESS 0{frame + 1} / 04
          </span>
          <span className="text-ash">/</span>
          <button
            aria-label={paused ? "Play witness reel" : "Pause witness reel"}
            onClick={() => setPaused(!paused)}
            className="inline-flex items-center gap-2 text-ash hover:text-chalk py-1"
          >
            {paused ? <Play size={11} /> : <Pause size={11} />}
            {stopped ? "PAUSED" : "AUTO"}
          </button>
        </div>
        <div
          className="grid grid-cols-4 gap-2 w-full max-w-xs"
          role="group"
          aria-label="Witness timeline"
        >
          {frames.map(([name], i) => (
            <button
              key={name}
              className="py-3 group"
              onClick={() => {
                setFrame(i);
                setPaused(true);
              }}
              aria-pressed={frame === i}
              aria-label={name}
            >
              <span className="block h-[2px] bg-hairline group-hover:bg-ash">
                {i <= frame && (
                  <span
                    key={frame}
                    onAnimationEnd={() => setFrame((frame + 1) % frames.length)}
                    style={{
                      animationPlayState: stopped ? "paused" : "running",
                    }}
                    className={`block h-full bg-chalk ${frame === i && !paused ? "exposure" : ""}`}
                  />
                )}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
