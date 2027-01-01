import type { Json } from "@gb/db";
import type { NextRequest } from "next/server";
import { isAppLocale } from "@/i18n/config";
import { loadMessages } from "@/i18n/messages";
import { AiBusyError, askGemini, geminiConfig } from "@/lib/ai/gemini";
import { getBuild } from "@/lib/builds/queries";
import { getShellSession } from "@/lib/session";
import { MIN_CARDS, possibleCards } from "@/lib/summary/figures";
import { lastWorkshop, summarySource } from "@/lib/summary/queries";
import { rowToSummary, SUMMARY_COLUMNS } from "@/lib/summary/stored";
import type { WriteAnswer, WriteError } from "@/lib/summary/types";
import { writeSummary } from "@/lib/summary/writing";
import { createClient } from "@/lib/supabase/server";

/** Long enough for the 60 seconds the AI service may take, and the reads around it. */
export const maxDuration = 90;
const AI_TIMEOUT_MS = 60_000;

const STATUS: Record<WriteError, number> = {
  notConfigured: 503,
  limit: 429,
  tooLittle: 422,
  busy: 503,
  failed: 502,
};
const answer = (data: WriteAnswer, status = 200) => Response.json(data, { status });
const refuse = (error: WriteError) => answer({ error }, STATUS[error]);

/**
 * Writes the summary of one of the user's builds (build-summary-cards: Writing a
 * Summary). The request is counted by the database before the AI service is called, and
 * a failure leaves the previous summary as it was.
 */
export async function POST(
  request: NextRequest,
  { params }: RouteContext<"/builds/[id]/summary/write">,
) {
  const [{ id }, session] = await Promise.all([params, getShellSession()]);
  const build = session ? await getBuild(id) : null;
  if (!session || !build || build.ownerId !== session.userId) {
    return new Response(null, { status: 404 });
  }
  const body = (await request.json().catch(() => null)) as { locale?: unknown } | null;
  const locale = body?.locale;
  if (!isAppLocale(locale)) return new Response(null, { status: 400 });

  const config = geminiConfig();
  if (!config) return refuse("notConfigured");
  const [source, messages, english] = await Promise.all([
    summarySource(build),
    loadMessages(locale),
    loadMessages("en"),
  ]);
  const cards = possibleCards(source, locale, messages);
  if (cards.length < MIN_CARDS) return refuse("tooLittle");

  const supabase = await createClient();
  const { data: allowed, error: claimError } = await supabase.rpc("claim_ai_request", {
    p_build_id: id,
  });
  if (claimError) return refuse("failed");
  if (!allowed) return refuse("limit");

  try {
    const signal = AbortSignal.timeout(AI_TIMEOUT_MS);
    const written = await writeSummary({
      source,
      cards,
      locale,
      english,
      ask: (question) => askGemini(config, question, signal),
    });
    if (!written) throw new Error("both answers were refused");
    const { data: previous } = await supabase
      .from("build_summaries")
      .select("workshop")
      .eq("build_id", id)
      .maybeSingle();
    const { data, error } = await supabase
      .from("build_summaries")
      .upsert({
        build_id: id,
        locale,
        workshop: previous ? previous.workshop : await lastWorkshop(session.userId),
        post: written.post,
        cards: written.cards as unknown as NonNullable<Json>,
        written_at: new Date().toISOString(),
      })
      .select(SUMMARY_COLUMNS)
      .single();
    const summary = data ? rowToSummary(data) : null;
    if (error || !summary) throw new Error(error?.message ?? "the stored summary is unreadable");
    return answer({ summary });
  } catch (error) {
    // The message only: it holds no key, note or remark.
    console.error("Summary writing failed:", (error as { message?: unknown }).message);
    return refuse(error instanceof AiBusyError ? "busy" : "failed");
  }
}
