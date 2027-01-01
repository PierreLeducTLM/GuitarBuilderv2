import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { SummaryPage } from "@/components/summary/SummaryPage";
import { resolveLocale } from "@/i18n/config";
import { loadMessages } from "@/i18n/messages";
import { getBuild } from "@/lib/builds/queries";
import { DEFAULT_ROUTE } from "@/lib/routes";
import { getShellSession } from "@/lib/session";
import { MIN_CARDS, missingData, possibleCards } from "@/lib/summary/figures";
import { getSummary, summarySource } from "@/lib/summary/queries";

/** build-summary-cards: the technical summary of a build, for its owner and administrators. */
export default async function BuildSummaryPage({ params }: PageProps<"/builds/[id]/summary">) {
  const { id } = await params;
  const [session, build, summary] = await Promise.all([
    getShellSession(),
    getBuild(id),
    getSummary(id),
  ]);
  if (!session || !build) redirect(DEFAULT_ROUTE);
  let missing = null;
  if (build.ownerId === session.userId) {
    const source = await summarySource(build);
    const cards = possibleCards(source, "en", await loadMessages("en"));
    if (cards.length < MIN_CARDS) missing = missingData(source, cards);
  }
  return (
    <SummaryPage
      summary={summary}
      missing={missing}
      defaultLocale={resolveLocale(await getLocale())}
    />
  );
}
