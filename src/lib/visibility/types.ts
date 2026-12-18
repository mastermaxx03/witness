export type Trials = 1 | 2 | 3;
export interface DiscoveryInput {
  url: string;
  questionCount?: 5 | 10 | 20;
  trialsPerQuestion?: Trials;
}
export interface Brand {
  name: string;
  domain: string;
  aliases?: string[];
}
export interface Product {
  name: string;
  category: string;
  isDirectory: boolean;
  useCases: string[];
  repository?: string;
}
export interface Competitor extends Brand {
  repository?: string;
  frequency: number;
  selected: boolean;
  directEvidence?: string;
}
export interface Prompt {
  id: string;
  question: string;
  useCase?: string;
}
export interface DiscoveryResult extends Product {
  domain: string;
  questionCount: number;
  trialsPerQuestion: Trials;
  competitors: Competitor[];
  prompts: Prompt[];
  warnings: string[];
}
export interface SearchResult {
  url: string;
  title?: string;
  snippet?: string;
  // Optional verified mapping from repository to product.
  homepage?: string;
  productName?: string;
  directEvidence?: string;
}
export interface DiscoveryDependencies {
  fetch: (url: string, options: RequestInit) => Promise<Response>;
  search: (query: string) => Promise<SearchResult[]>;
  llm: (instruction: string) => Promise<unknown>;
}
export interface Engine {
  provider: string;
  model: string;
  temperature: number;
}
export interface RunConfig {
  brand: Brand;
  competitors: Brand[];
  prompts: Prompt[];
  engines: Engine[];
  trialsPerQuestion?: Trials;
  forceRefresh?: boolean;
}
export interface CacheKey extends Engine {
  prompt: string;
  trial: Trials;
}
export interface SavedAnswer {
  id: string;
  answer: string;
  createdAt: Date;
}
export interface AnswerCache {
  get(key: CacheKey): Promise<SavedAnswer | undefined>;
  set(key: CacheKey, answer: string): Promise<SavedAnswer>;
}
export type Provider = (key: CacheKey, signal: AbortSignal) => Promise<string>;
export interface RunnerOptions {
  beforeAttempt?: (job: Job) => Promise<void>;
  skip?: (job: Job) => boolean;
  onResult?: (result: TrialResult) => Promise<void>;
  cache: AnswerCache;
  providers: Record<string, Provider>;
  concurrency?: number;
  retries?: number;
  timeoutMs?: number;
  sleep?: (ms: number) => Promise<void>;
}
export interface Job extends CacheKey {
  promptId: string;
}
export type TrialAnswer = Job &
  SavedAnswer & { cacheHit: boolean; attempts: number };
export type TrialFailure = Job & { error: string; attempts: number };
export type TrialResult = TrialAnswer | TrialFailure;
export interface BrandScore {
  brand: Brand;
  mentions: number;
  mentionRate: number | null;
  share: number | null;
  rankedAnswers: number;
  averageRank: number | null;
}
export interface Metrics {
  total: number;
  successful: number;
  failed: number;
  target: BrandScore;
  competitors: BrandScore[];
  repeatedGroups: number;
  variance: number | null;
  inconsistentRate: number | null;
}
export interface Scorecard {
  overall: Metrics;
  perEngine: (Engine & Metrics)[];
}

export interface EngineOption extends Engine {
  label: string;
  available: boolean;
}

export interface ReviewDraft extends DiscoveryResult {
  providers: string[];
  manual: boolean;
  generatedUses: string[];
}
