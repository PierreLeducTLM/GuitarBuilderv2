import { OverviewView } from "@/components/builds/OverviewView";
import { getSummary } from "@/lib/summary/queries";

export default async function BuildOverviewPage({ params }: PageProps<"/builds/[id]/overview">) {
  const summary = await getSummary((await params).id);
  return (
    <OverviewView
      summary={
        summary && summary !== "failed"
          ? {
              title: summary.cards.cover.title,
              cards: summary.cards.figures.length + 2,
              writtenAt: summary.writtenAt,
            }
          : summary
      }
    />
  );
}
