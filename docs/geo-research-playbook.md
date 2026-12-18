# GEO Research & Recommendation Playbook (Reference for Codex)

This document synthesizes peer-reviewed Generative Engine Optimization (GEO) research, 2025-2026 citation studies, and lessons from `specter-geo` (`aggregate.mjs`, `findings.mjs`, `recommend.mjs`) so **WITNESS / Visible** generates grounded, evidence-backed Next Steps and a single `0-100` GEO Score.

---

## 1. Single GEO Score Formula (`0-100`)

Adapted directly from `specter-geo`'s `visibilityScore()` in `aggregate.mjs`:
- **Scope:** Score **unbranded buyer questions only** (never mix branded queries into the headline visibility score).
- **Per-answer score (0-100):**
  - Not mentioned: `0`
  - Mentioned (positive/neutral): `55`
  - Explicit list-rank bonus: `+30` for `#1`, `+20` for `#2-#3`, `+10` for `#4-#5`
  - Own-domain cited / linked bonus: `+15` (capped at `100`)
- **Overall GEO Score:** Average across all successful AI answers (excluding failed trials from the denominator).
- **Do not** scale scores against arbitrary targets; report measured rates directly.

---

## 2. What Actually Works (Research Findings)

### A. Passage-Level Evidence Beats Keywords (Aggarwal et al., KDD 2024 — *GEO: Generative Engine Optimization*)
Evaluated across `GEO-bench`:
1. **Expert Quotations (+up to 41% visibility):** Attributed quotes from domain practitioners, customers, or reports create cleanly liftable passages.
2. **Concrete Statistics (+~31% visibility):** Replacing vague claims ("fast", "reliable") with verifiable numbers, benchmarks, or pricing/latency metrics.
3. **Explicit Source Citations (+~28% overall; +115% for rank-#5 underdogs):** Citing primary benchmarks, docs, or studies helps smaller SaaS sites overtake larger incumbents.
4. **Fluency & Scannable Structure (+~28% visibility):** Clean headings, short summary paragraphs, and comparison tables make passages easy for RAG/LLM summarizers to extract.

### B. Placement, Structure & Freshness (2025-2026 Studies + `specter-geo`)
- **Answer-First Layout:** ~44% of citations come from the **first 30% of a page**. Put a 1-2 sentence direct answer and key spec table at the very top of comparison/use-case pages.
- **Schema Markup (JSON-LD):** `FAQPage`, `TechArticle`, `SoftwareApplication`, and `Organization` schema reduce entity ambiguity and support Google/Gemini indexing (noted as ~67% discoverability lift in `specter-geo` notes).
- **Recency Matters:** Web-grounded assistants (especially ChatGPT Search) disproportionately cite pages updated within the last 1-3 months (`dateModified`).
- **Underdogs Can Win:** ~75% of citations go to domains under authority 80—focused, evidence-dense pages on specific buyer use cases beat broad marketing pages.

### C. Owned Domain + Third-Party Consensus Loop
- **Owned Sites + Listings:** High-performing brands pair strong **first-party docs/comparison pages** with corroborated **third-party listings** (G2, Capterra, GitHub, Reddit, StackOverflow, review directories).
- If Google Top 10 surfaces third-party comparison sites (e.g. `sourceforge.net`, `g2.com`, blog comparisons) while **Owned-Domain Visibility is 0%**, engines rely on those third parties to describe you.

---

## 3. What Does NOT Work (Avoid Recommending These)

1. **Keyword Stuffing (~8% worse visibility in KDD 2024 GEO paper):** Repeating product/category keywords unnaturally hurts fluency and lowers LLM citation likelihood.
2. **Generic "Write more blog posts" advice:** 85% of retrieved pages are never cited; vague content without hard stats, comparisons, or answer-first formatting gets ignored.
3. **Relying on `/llms.txt` as a primary ranking fix:** Fewer than 6-10% of top domains ship it, and major engines (OpenAI, Google, Anthropic) do not treat it as a core ranking signal. Fine as optional DX hygiene, never pitch it as a primary visibility fix.
4. **Hiding behind vague marketing copy:** Pages without explicit use-case specs, integrations, pricing clarity, or verifiable facts lose to concrete competitor pages.

---

## 4. Rules for Generating Next Steps in WITNESS

Adapted from `specter-geo/pipeline/lib/analysis/recommend.mjs`:
1. **Every recommendation MUST cite measured audit evidence:** Name the exact omitted buyer question(s), the exact winning rival(s), and the exact Google Top 10 third-party URLs/domains surfaced. Never emit generic advice that would read identically for any company.
2. **Keep recommendations deterministic (or strictly evidence-bound):** Map directly from measured gaps—no invented claims, no fake "AI agent fixing your site" animations.
3. **Concrete recommendation triggers to implement:**
   - **Rule 1 — Omission + Rival Takeover on Owned Gap (`AI omitted` + `Owned Google = 0%`):**
     - *Action:* Publish an **answer-first comparison/use-case page** targeting the exact omitted buyer question(s) where `[competitors]` won, opening in the top 30% with a direct answer, a feature/benchmark table (hard statistics), customer/expert proof quotes, and `FAQPage`/`SoftwareApplication` JSON-LD schema.
   - **Rule 2 — Third-Party / Directory Anchor (`Third-party Google > 0%` while `Owned Google = 0%`):**
     - *Action:* Claim/update profiles and factual comparisons on the exact third-party domains surfaced in Google Top 10 (e.g., `sourceforge.net`, `g2.com`, comparison pages), since AI search engines cross-check third-party consensus when your own domain doesn't rank.
   - **Rule 3 — Cited / Ranked Partial Visibility (`Mentioned in AI`, but below `#1` or missing citations):**
     - *Action:* Add **verifiable statistics, cited benchmarks, and recent `dateModified` updates** to the existing landing/docs page for that use case (per KDD 2024 GEO lifts: +31% stats, +41% quotes, +28% citations), and **avoid keyword stuffing** (-8%).
   - **Rule 4 — High Trial-to-Trial Variance (when `trials > 1` and `inconsistentRate > 0`):**
     - *Action:* Stabilize inconsistent prompts by tightening factual positioning on the product's core category & differentiators across both owned docs and top comparison pages, then **re-run the exact same fixed question set** after shipping changes so movement is measured cleanly.
