import type { EngineOption } from "../types";
import { brightDataDataset } from "../runner/brightdata";

export function engineOptions(
  env: NodeJS.ProcessEnv = process.env,
): EngineOption[] {
  const groq = env.LLM_BASE_URL?.startsWith("https://api.groq.com/");
  const hasBrightData = !!env.BRIGHTDATA_API_KEY?.trim();
  return [
    {
      label: "Gemini",
      provider: "gemini",
      model: "gemini-3.1-flash-lite",
      temperature: 0.7,
      available: !!env.GEMINI_API_KEY?.trim(),
    },
    {
      label: "Google Search",
      provider: "serper",
      model: "google-search",
      temperature: 0,
      available: !!env.SERPER_API_KEY?.trim(),
    },
    {
      label: "OpenAI/Groq",
      provider: groq ? "groq" : "openai",
      model: env.LLM_MODEL?.trim() || "",
      temperature: 0.7,
      available: !!(env.LLM_API_KEY?.trim() && env.LLM_MODEL?.trim()),
    },
    {
      label: "ChatGPT",
      provider: "chatgpt",
      model: "chatgpt-search",
      temperature: 0.7,
      available: hasBrightData && !!brightDataDataset("chatgpt", env),
    },
    {
      label: "Google AI Overviews",
      provider: "ai-overviews",
      model: "google-ai-overviews",
      temperature: 0,
      available: hasBrightData && !!brightDataDataset("ai-overviews", env),
    },
    {
      label: "Perplexity",
      provider: "perplexity",
      model: "perplexity-search",
      temperature: 0.7,
      available: hasBrightData && !!brightDataDataset("perplexity", env),
    },
  ];
}
