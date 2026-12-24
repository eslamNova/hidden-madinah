import Anthropic from "@anthropic-ai/sdk";

/**
 * Claude client for the visitor-facing AI: قنديل (the guide chat) and the
 * trip planner's request reader. Server-side only: ANTHROPIC_API_KEY must
 * never reach the browser (no NEXT_PUBLIC_ prefix).
 *
 *   CLAUDE_MODEL   default claude-haiku-5-5 (the cheapest); set e.g. claude-opus-5-5 only on purpose
 *   CLAUDE_EFFORT  default low (short grounded answers don't need more)
 *
 * Offline content scripts still use src/lib/ai/gemini.ts.
 */

let client: Anthropic | null = null;

export function claude(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
  // One quick retry: a visitor is waiting, and the route has its own fallback text.
  client ??= new Anthropic({ apiKey, maxRetries: 1, timeout: 45_000 });
  return client;
}

export const DEFAULT_MODEL = "claude-haiku-5-5";

export function chatModel(): string {
  return process.env.CLAUDE_MODEL?.trim() || DEFAULT_MODEL;
}

type Effort = "low" | "medium" | "high" | "xhigh" | "max";
const EFFORTS: Effort[] = ["low", "medium", "high", "xhigh", "max"];

function chatEffort(): Effort {
  const e = process.env.CLAUDE_EFFORT?.trim() as Effort | undefined;
  return e && EFFORTS.includes(e) ? e : "low";
}

/**
 * If a safety classifier declines a request, Opus, Sonnet and Fable models can
 * re-run it on a fallback model inside the same call. Haiku has no
 * server-side fallback, so nothing is sent for it.
 */
function fallbackParams(model: string): { betas?: Anthropic.Beta.AnthropicBeta[]; fallbacks?: "default" } {
  return /^claude-(opus|sonnet|fable)-/.test(model)
    ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }
    : {};
}

export type Usage = {
  /** All prompt tokens, cached or not (the same meaning the logs had with Gemini). */
  inputTokens: number;
  /** Includes thinking, which is billed as output. */
  outputTokens: number;
  /** Prompt tokens read from the cache. */
  cachedTokens: number;
};

function toUsage(u: Anthropic.Beta.BetaUsage): Usage {
  const read = u.cache_read_input_tokens ?? 0;
  return {
    inputTokens: u.input_tokens + (u.cache_creation_input_tokens ?? 0) + read,
    outputTokens: u.output_tokens,
    cachedTokens: read,
  };
}

export type ChatTurn = { role: "user" | "assistant"; text: string };

/** The API wants the conversation to open with the visitor. */
function toMessages(turns: ChatTurn[]): Anthropic.Beta.BetaMessageParam[] {
  const first = turns.findIndex((t) => t.role === "user");
  return (first < 0 ? [] : turns.slice(first)).map((t) => ({ role: t.role, content: t.text }));
}

/**
 * Streamed chat. Yields text deltas only (thinking stays hidden). `system`
 * is a list of blocks so the caller can mark the stable part for caching.
 */
export async function* streamChat(opts: {
  system: Anthropic.Beta.BetaTextBlockParam[];
  turns: ChatTurn[];
  maxTokens?: number;
  onUsage?: (usage: Usage) => void;
  onModel?: (model: string) => void;
}): AsyncGenerator<string> {
  const model = chatModel();
  const stream = claude().beta.messages.stream({
    model,
    max_tokens: opts.maxTokens ?? 8000,
    system: opts.system,
    messages: toMessages(opts.turns),
    output_config: { effort: chatEffort() },
    ...fallbackParams(model),
  });
  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") yield event.delta.text;
  }
  const final = await stream.finalMessage();
  opts.onModel?.(final.model);
  opts.onUsage?.(toUsage(final.usage));
  // The whole chain declined: let the caller treat it like an outage.
  if (final.stop_reason === "refusal") throw new Error("refusal");
}

/**
 * One call that must come back as JSON matching `schema` (structured
 * outputs: every object needs additionalProperties: false). Throws if the
 * reply doesn't parse, so callers never act on a half-formed object.
 */
export async function generateJson<T>(opts: {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
}): Promise<{ data: T; usage: Usage; model: string }> {
  const model = chatModel();
  const res = await claude().beta.messages.create({
    model,
    max_tokens: 4000,
    system: opts.system,
    messages: [{ role: "user", content: opts.prompt }],
    output_config: { effort: "low", format: { type: "json_schema", schema: opts.schema } },
    ...fallbackParams(model),
  });
  if (res.stop_reason === "refusal") throw new Error("refusal");
  const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  if (!text) throw new Error(`Empty JSON response (stop: ${res.stop_reason ?? "unknown"})`);
  return { data: JSON.parse(text) as T, usage: toUsage(res.usage), model: res.model };
}
