import { lookup } from "node:dns/promises";
import { get as httpsGet } from "node:https";
import { get as httpGet } from "node:http";
import ipaddr from "ipaddr.js";
import { resolveSerperUrl, websiteUrl } from "./domains";
import { ServiceError } from "./errors";
import type { DiscoveryDependencies, SearchResult } from "../types";

export { ServiceError };

export function publicAddress(ip: string) {
  return ipaddr.process(ip).range() === "unicast";
}

// Pin the connection to a validated address while preserving TLS hostname checks.
export async function fetchPublic(
  input: string,
  options: RequestInit = {},
  redirects = 0,
): Promise<Response> {
  const url = websiteUrl(input);
  const addresses = await lookup(url.hostname, { all: true });
  if (!addresses.length || addresses.some((a) => !publicAddress(a.address)))
    throw Error("Private address");
  const addr = addresses.find((a) => a.family === 4) ?? addresses[0];
  const get = url.protocol === "https:" ? httpsGet : httpGet;
  return new Promise((resolve, reject) => {
    const req = get(
      url,
      {
        agent: false,
        family: addr.family,
        signal: options.signal ?? undefined,
        lookup: (_, __, cb) => cb(null, addr.address, addr.family),
        headers: {
          accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
          "accept-language": "en-US,en;q=0.9",
          "user-agent":
            "Mozilla/5.0 (compatible; WitnessDiscovery/1.0; +https://github.com)",
        },
      },
      (res) => {
        res.on("error", reject);
        const status = res.statusCode ?? 500;
        if (
          status >= 300 &&
          status < 400 &&
          res.headers.location &&
          redirects < 4
        ) {
          res.destroy();
          try {
            resolve(
              fetchPublic(
                new URL(res.headers.location, url).href,
                options,
                redirects + 1,
              ),
            );
          } catch (e) {
            reject(e);
          }
          return;
        }
        if (status !== 200) {
          res.destroy();
          reject(new ServiceError("Site returned HTTP " + status));
          return;
        }
        if (!res.headers["content-type"]?.toLowerCase().includes("text/html")) {
          res.destroy();
          reject(new ServiceError("Site did not return HTML"));
          return;
        }
        const chunks: Buffer[] = [];
        let bytes = 0;
        res.on("data", (chunk: Buffer) => {
          bytes += chunk.length;
          if (bytes > 3000000) {
            reject(Error("Page too large"));
            res.destroy();
            return;
          }
          chunks.push(chunk);
        });
        res.on("end", () =>
          resolve(new Response(Buffer.concat(chunks).toString())),
        );
      },
    );
    req.on("error", reject);
  });
}

async function post(
  service: string,
  url: string,
  headers: Record<string, string>,
  body: unknown,
) {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
      redirect: "error",
    });
    if (response.ok) return response.json();
    if (response.status < 500 || attempt >= 1)
      throw new ServiceError(service + " HTTP " + response.status);
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

export function liveDependencies(): DiscoveryDependencies {
  const { GEMINI_API_KEY, SERPER_API_KEY } = process.env;
  if (!GEMINI_API_KEY || !SERPER_API_KEY)
    throw new ServiceError("Missing Gemini or Serper key");
  return {
    fetch: fetchPublic,
    async search(q) {
      const data = await post(
        "Serper",
        "https://google.serper.dev/search",
        { "X-API-KEY": SERPER_API_KEY },
        { q, num: 10 },
      );
      if (!Array.isArray(data.organic))
        throw new ServiceError("Invalid Serper response");
      return data.organic.map(
        (item: {
          link: string;
          displayedLink?: string;
          title: string;
          snippet: string;
        }): SearchResult => ({
          url: resolveSerperUrl(item.link, item.displayedLink),
          title: item.title,
          snippet: item.snippet,
        }),
      );
    },
    async llm(instruction) {
      const data = await post(
        "Gemini",
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent",
        { "x-goog-api-key": GEMINI_API_KEY },
        {
          contents: [{ parts: [{ text: instruction }] }],
          generationConfig: {
            responseJsonSchema: instruction.startsWith("Classify")
              ? {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "integer" },
                      url: { type: "string" },
                      directEvidence: { type: "string" },
                      name: { type: "string" },
                    },
                    required: ["id", "url", "name", "directEvidence"],
                  },
                }
              : instruction.startsWith("Extract")
                ? {
                    type: "object",
                    properties: {
                      name: { type: "string" },
                      category: { type: "string" },
                      isDirectory: { type: "boolean" },
                      searchNames: { type: "array", items: { type: "string" } },
                      useCases: { type: "array", items: { type: "string" } },
                      repository: { type: "string" },
                    },
                    required: [
                      "name",
                      "category",
                      "isDirectory",
                      "useCases",
                      "searchNames",
                    ],
                  }
                : {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        question: { type: "string" },
                        useCase: { type: "string" },
                      },
                      required: ["question", "useCase"],
                    },
                  },
            responseMimeType: "application/json",
            temperature: 0.2,
            maxOutputTokens: 4096,
          },
        },
      );
      try {
        return JSON.parse(data.candidates[0].content.parts[0].text);
      } catch {
        throw new ServiceError("Gemini did not return usable JSON");
      }
    },
  };
}
