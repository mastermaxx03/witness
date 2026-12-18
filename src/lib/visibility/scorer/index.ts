import type {
  BrandScore,
  Metrics,
  RunConfig,
  Scorecard,
  TrialResult,
} from "../types";
import { matcher, visibleText } from "./mentions";
import { rank } from "./rank";

function percent(count: number, total: number) {
  return total ? (count / total) * 100 : null;
}

function metrics(config: RunConfig, results: TrialResult[]): Metrics {
  const answers = results.flatMap((row) =>
    "answer" in row ? [{ row, text: visibleText(row.answer) }] : [],
  );
  const groups = new Map<string, number[]>();
  const scores: BrandScore[] = [config.brand, ...config.competitors].map(
    (brand, index) => {
      const pattern = matcher(brand);
      let mentions = 0,
        rankedAnswers = 0,
        sum = 0;
      for (const { row, text } of answers) {
        const hit = Number(pattern.test(text));
        mentions += hit;
        if (index === 0) {
          const key = JSON.stringify([row.provider, row.model, row.promptId]);
          const group = groups.get(key) ?? [];
          group.push(hit);
          groups.set(key, group);
        }
        if (!hit) continue;
        const position = rank(text, pattern);
        if (position !== null) {
          rankedAnswers++;
          sum += position;
        }
      }
      return {
        brand,
        mentions,
        mentionRate: percent(mentions, answers.length),
        share: null,
        rankedAnswers,
        averageRank: rankedAnswers ? sum / rankedAnswers : null,
      };
    },
  );
  const totalMentions = scores.reduce((sum, score) => sum + score.mentions, 0);
  for (const score of scores)
    score.share = percent(score.mentions, totalMentions);

  const variances = [...groups.values()]
    .filter((group) => group.length > 1)
    .map((group) => {
      const p = group.reduce((a, b) => a + b, 0) / group.length;
      return p * (1 - p);
    });
  return {
    total: results.length,
    successful: answers.length,
    failed: results.length - answers.length,
    target: scores[0],
    competitors: scores.slice(1),
    repeatedGroups: variances.length,
    variance: variances.length
      ? variances.reduce((a, b) => a + b, 0) / variances.length
      : null,
    inconsistentRate: percent(
      variances.filter((v) => v > 0).length,
      variances.length,
    ),
  };
}

export function score(config: RunConfig, results: TrialResult[]): Scorecard {
  return {
    overall: metrics(config, results),
    perEngine: config.engines.map((engine) => ({
      ...engine,
      ...metrics(
        config,
        results.filter(
          (r) => r.provider === engine.provider && r.model === engine.model,
        ),
      ),
    })),
  };
}
