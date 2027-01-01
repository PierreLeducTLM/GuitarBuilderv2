import type { NextRequest } from "next/server";
import { drawCard } from "@/lib/summary/picture/draw";
import { getSummary } from "@/lib/summary/queries";

/**
 * A card of a build's summary as a PNG (build-summary-cards: Card Pictures, Summary
 * Access). Read with the visitor's own access: anyone but the owner and administrators
 * finds nothing. Cards are numbered from 1, the cover.
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteContext<"/builds/[id]/summary/card/[n]">,
) {
  const { id, n } = await params;
  const notFound = new Response(null, { status: 404 });
  if (!/^[1-9]$/.test(n)) return notFound;
  const summary = await getSummary(id);
  if (!summary || summary === "failed") return notFound;
  const picture = await drawCard(summary.cards, Number(n) - 1, summary.workshop, {
    "Cache-Control": "private, no-store",
  });
  return picture ?? notFound;
}
