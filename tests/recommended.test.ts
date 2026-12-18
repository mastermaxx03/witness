import { it, expect } from "vitest";
import {
  recommendations,
  recommendationIndex,
} from "@/lib/visibility/recommendations";
import { organic } from "@/lib/visibility/dossier";
import type { TrialAnswer } from "@/lib/visibility/types";

const brand = { name: "Supabase", domain: "supabase.com" };
const engine = { provider: "gemini", model: "test", temperature: 0 };
const config = {
  brand,
  competitors: [{ name: "Firebase", domain: "firebase.google.com" }],
  prompts: [],
  engines: [engine],
};
const sample: TrialAnswer = {
  ...engine,
  promptId: "a",
  prompt: "What tools?",
  trial: 1,
  attempts: 1,
  id: "a",
  answer:
    "1. **Pinecone** — a managed vector database\n2. Pinecone\n3. Firebase",
  createdAt: new Date(),
  cacheHit: false,
};

it("separates product recommendations from feature headings and known brands", () => {
  const labels = recommendations(
    `### 1. Supabase (BaaS)
* **Best for:** Database workloads
* **Authentication:** OAuth
### 2. Managed Real-Time Platforms
* **[Ably](https://ably.com/):** Messaging
* **[Firebase Auth](https://firebase.google.com):** Authentication
### 3. Xano (No code)
Choose **Xano** for a no-code team.
* **Top Recommendations:** **Ably** or **Pusher**.
1. **Binary Serialization:** Use **Protocol Buffers** or **MessagePack**.
### 4. Cloud-Native / "All-in-One" Platforms`,
    [brand, ...config.competitors],
  );
  expect(labels.map((l) => l.name)).toEqual(["Ably", "Xano", "Pusher"]);
  expect(labels[0].domain).toBe("ably.com");
});
it("counts one recommendation per answer, ignoring plain mentions, failures and searches", () => {
  const rows = [
    sample,
    { ...sample, answer: "Pinecone is not suitable." },
    { ...sample, provider: "serper", answer: "1. Other" },
    {
      ...engine,
      promptId: "a",
      prompt: "?",
      trial: 1 as const,
      error: "timeout",
      attempts: 1,
    },
  ];
  const index = recommendationIndex(config, rows);
  expect(index.products.map((p) => p.name)).toEqual(["Pinecone"]);
  expect(index.count(rows, index.products[0])).toBe(1);
  expect(config.competitors).toHaveLength(1);
});
it("counts every organic listing separately from distinct searches including unrelated titles", () => {
  const search = {
    ...sample,
    provider: "serper",
    answer:
      "1. Test https://blog.example.org/a\n2. Other https://example.org/b\n3. Result https://site.org/\n11. Extra https://site.org/extra",
  };
  const data = organic(
    [search, { ...search, answer: "3. A https://example.org/a" }, sample],
    brand,
  );
  expect(data.topDomains).toEqual([
    { domain: "example.org", appearances: 3, searches: 2 },
    { domain: "site.org", appearances: 1, searches: 1 },
  ]);
  expect(data.titles).toBe(0);
});

it("rejects headings and comparison criteria across unrelated categories", () => {
  const text = `### 1. Funnel Attribution
2. **Invoice Reconciliation** — Track all payments
* **Patient Scheduling:** Automate follow-ups
**Campaign Performance**
1. [Client Management](https://example.org/guide)
**Ignored** is not recommended
| Buyer Need | Recommended Tool |
| --- | --- |
| **Employee Onboarding** | **BambooHR** |
| **Sales Forecasting** | Pipedrive |`;
  expect(recommendations(text, []).map((p) => p.name)).toEqual([
    "BambooHR",
    "Pipedrive",
  ]);
});
it("accepts affirmative picks, product descriptions and corroborated links", () => {
  const text = `I recommend **Help Scout** for support.
1. [Figma](https://figma.com/)
2. **FreshBooks** — a cloud bookkeeping platform
3. **Acme** 
4. **Growth Analytics**`;
  expect(recommendations(text, []).map((p) => p.name)).toEqual([
    "Help Scout",
    "Figma",
    "FreshBooks",
  ]);
});

it("does not promote feature fields or count a recommendation verb as part of the product", () => {
  expect(
    recommendations(
      `* **Database:** A visual PostgreSQL database builder.
* **Customer Records:** A secure platform for client details
1. **Choose Xano** if you need no-code
2. **Pricing Models**
3. **Choose Your Plan**`,
      [],
    ),
  ).toEqual([{ name: "Xano", domain: "" }]);
});
