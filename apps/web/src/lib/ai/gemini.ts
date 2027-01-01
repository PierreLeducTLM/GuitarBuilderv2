import "server-only";
import { setTimeout as wait } from "node:timers/promises";
import { GoogleGenAI } from "@google/genai";

/** A current Gemini Flash model; the operator can name another (GEMINI_MODEL). */
export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";

export interface GeminiConfig {
  apiKey: string;
  model: string;
}

/**
 * The AI service's server-only configuration, or null when the key is not set
 * (build-summary-cards: AI Configuration and Failures). Never NEXT_PUBLIC_.
 */
export function geminiConfig(
  env: Record<string, string | undefined> = process.env,
): GeminiConfig | null {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return { apiKey, model: env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL };
}

export interface GeminiQuestion {
  /** The rules the model follows. */
  system: string;
  input: string;
  /** The JSON Schema of the answer. */
  schema: Record<string, unknown>;
}

/** The model was overloaded (HTTP 503) each time it was asked. */
export class AiBusyError extends Error {
  override name = "AiBusyError";
}

/** The pauses before asking an overloaded model again: about 30 seconds together. */
const BUSY_WAITS_MS = [2_000, 4_000, 8_000, 16_000];

const isOverloaded = (error: unknown) => (error as { status?: unknown } | null)?.status === 503;

/**
 * Asks for a JSON answer and returns its text. Google is told not to keep the exchange
 * (`store: false`), and only an overloaded model is asked again. Throws an
 * AiBusyError when it stays overloaded, and another error when the service refuses, fails,
 * stops early or `signal` ends the wait.
 */
export async function askGemini(
  config: GeminiConfig,
  question: GeminiQuestion,
  signal: AbortSignal,
  busyWaitsMs: readonly number[] = BUSY_WAITS_MS,
): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await askOnce(config, question, signal);
    } catch (error) {
      if (!isOverloaded(error)) throw error;
      const pause = busyWaitsMs[attempt];
      const busy = new AiBusyError((error as Error).message);
      if (pause === undefined) throw busy;
      // Up to a quarter longer, so that requests refused together do not return together.
      await wait(pause * (1 + Math.random() / 4), undefined, { signal }).catch(() => {
        throw busy;
      });
    }
  }
}

async function askOnce(
  config: GeminiConfig,
  { system, input, schema }: GeminiQuestion,
  signal: AbortSignal,
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: config.apiKey });
  const answer = await ai.interactions.create(
    {
      model: config.model,
      input,
      system_instruction: system,
      store: false,
      generation_config: { temperature: 0.7, max_output_tokens: 16384 },
      response_format: { type: "text", mime_type: "application/json", schema },
    },
    { retries: { strategy: "none" }, signal },
  );
  if (answer.status !== "completed" || !answer.output_text) {
    throw new Error(`The AI service gave no answer (${answer.status})`);
  }
  return answer.output_text;
}
