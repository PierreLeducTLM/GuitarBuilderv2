import "server-only";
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

/**
 * Asks for a JSON answer and returns its text. Google is told not to keep the exchange
 * (`store: false`), and a failed request is not repeated. Throws when the service
 * refuses, fails, stops early or `signal` ends the wait.
 */
export async function askGemini(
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
