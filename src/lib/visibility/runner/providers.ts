import type { Provider } from "../types";
import { ProviderError } from "./retry";
import { resolveSerperUrl } from "../discovery/domains";
import {
  askBrightData,
  brightDataDataset,
  type BrightDataEngine,
} from "./brightdata";

export function adapters(
  env = process.env,
  send = fetch,
): Record<string, Provider> {
  async function post(
    url: string,
    headers: Record<string, string>,
    body: unknown,
    signal: AbortSignal,
  ) {
    const response = await send(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal,
      cache: "no-store",
      redirect: "error",
    });
    if (!response.ok) {
      const header = response.headers.get("retry-after");
      const delay =
        header && isNaN(Number(header))
          ? Date.parse(header) - Date.now()
          : Number(header) * 1000;
      const data = await response.json().catch(() => null);
      const hint = data?.error?.details?.find?.(
        (d: { retryDelay?: string }) => d.retryDelay,
      )?.retryDelay;
      throw new ProviderError(
        response.status,
        Math.max(
          0,
          delay || 0,
          parseFloat(hint) * 1000 || 0,
          response.status === 429 && !header && !hint ? 60000 : 0,
        ),
      );
    }
    return response.json();
  }
  const chat: Provider = async ({ prompt, temperature, model }, signal) => {
    const base =
      env.LLM_BASE_URL?.trim().replace(/\/+$/, "") ||
      "https://api.openai.com/v1";
    const data = await post(
      base + "/chat/completions",
      { Authorization: "Bearer " + env.LLM_API_KEY },
      { model, temperature, messages: [{ role: "user", content: prompt }] },
      signal,
    );
    return data.choices?.[0]?.message?.content ?? "";
  };
  const brightdata =
    (engine: BrightDataEngine): Provider =>
    ({ prompt }, signal) =>
      askBrightData({
        engine,
        prompt,
        key: env.BRIGHTDATA_API_KEY ?? "",
        datasetId: brightDataDataset(engine, env),
        signal,
        send,
      });
  return {
    openai: chat,
    groq: chat,
    chatgpt: brightdata("chatgpt"),
    perplexity: brightdata("perplexity"),
    "ai-overviews": brightdata("ai-overviews"),
    gemini: async ({ prompt, temperature, model }, signal) => {
      const data = await post(
        "https://generativelanguage.googleapis.com/v1beta/models/" +
          encodeURIComponent(model) +
          ":generateContent",
        { "x-goog-api-key": env.GEMINI_API_KEY! },
        {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature },
        },
        signal,
      );
      return (
        data.candidates?.[0]?.content?.parts
          ?.filter((p: { thought?: boolean }) => !p.thought)
          .map((p: { text: string }) => p.text)
          .join("") ?? ""
      );
    },
    serper: async ({ prompt }, signal) => {
      const data = await post(
        "https://google.serper.dev/search",
        { "X-API-KEY": env.SERPER_API_KEY! },
        { q: prompt, num: 10 },
        signal,
      );
      if (!Array.isArray(data.organic)) return "";
      return data.organic
        .map(
          (
            {
              title,
              link,
              displayedLink,
              position,
            }: {
              title: string;
              link: string;
              displayedLink?: string;
              position: number;
            },
            i: number,
          ) =>
            String(position || i + 1) +
            ". " +
            title.replace(/\s+/g, " ") +
            " " +
            resolveSerperUrl(link, displayedLink),
        )
        .join("\n");
    },
  };
}
