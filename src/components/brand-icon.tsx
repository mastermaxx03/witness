"use client";
import { useState } from "react";
import { Box } from "lucide-react";
const logos: Record<string, string> = {
  gemini: "gemini",
  serper: "google",
  google: "google",
  "google search": "google",
  groq: "groq",
  openai: "openai",
  "openai/groq": "openai",
  chatgpt: "openai",
  claude: "claude",
  perplexity: "perplexity",
  "ai-overviews": "google",
  "google ai overviews": "google",
};
// Local product marks from Simple Icons. Other verified domains use a favicon.
const marks: Record<string, string> = {
  "socket.io": "socketdotio",
  "mongodb atlas vector search": "mongodb",
  cassandra: "apachecassandra",
  "google cloud vertex ai vector search": "googlecloud",
  "datastax astra db": "datastax",
  "aws opensearch service": "opensearch",
  pgvector: "postgresql",
};
for (const slug of "supabase firebase linear appwrite pocketbase redis pusher milvus elasticsearch mongodb opensearch convex asana jira shortcut plane neon qdrant".split(
  " ",
))
  marks[slug] = slug;
export function BrandIcon({
  name,
  engine,
  domain,
  size = 18,
}: {
  name?: string;
  engine?: string;
  domain?: string;
  size?: number;
}) {
  const [failed, setFailed] = useState("");
  const logo = engine
    ? Object.hasOwn(logos, engine.toLowerCase())
      ? logos[engine.toLowerCase()]
      : undefined
    : marks[
        (
          name ||
          domain?.replace(/^www\./, "").split(".")[0] ||
          ""
        ).toLowerCase()
      ];
  const style = { width: size, height: size };
  const classes = "inline-block align-middle shrink-0 mr-2";
  if (typeof logo === "string")
    return (
      <span
        aria-hidden
        className={classes + " bg-current"}
        style={{
          ...style,
          mask: "url(/engines/" + logo + ".svg) center/contain no-repeat",
        }}
      />
    );
  if (!domain && name)
    return (
      <span
        aria-hidden
        className={
          classes +
          " font-mono text-xs border border-current text-center leading-4"
        }
        style={style}
      >
        {name[0].toUpperCase()}
      </span>
    );
  if (!domain || failed === domain)
    return <Box aria-hidden className={classes + " text-ash"} size={size} />;
  return (
    <span
      className={classes + " bg-chalk light:bg-obsidian p-[2px]"}
      style={style}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        alt=""
        className="grayscale w-full h-full object-contain"
        referrerPolicy="no-referrer"
        src={
          "https://www.google.com/s2/favicons?sz=64&domain=" +
          encodeURIComponent(domain)
        }
        onError={() => setFailed(domain)}
      />
    </span>
  );
}
