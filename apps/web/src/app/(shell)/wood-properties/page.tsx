import { redirect } from "next/navigation";
import { WoodCalculator } from "@/components/wood/WoodCalculator";
import { getDesign } from "@/lib/designs/queries";
import { SIGN_IN_ROUTE } from "@/lib/routes";
import { getShellSession } from "@/lib/session";
import { listOwnWoodPanels } from "@/lib/wood/queries";

/**
 * wood-panel-properties: Calculator Access, and Plate Size from a Design: `?design=<id>`
 * of a design the user may read sets the target plate; any other id is ignored.
 */
export default async function WoodPropertiesPage({ searchParams }: PageProps<"/wood-properties">) {
  const [session, { design: designId }] = await Promise.all([getShellSession(), searchParams]);
  if (!session) redirect(SIGN_IN_ROUTE);
  const [panels, design] = await Promise.all([
    listOwnWoodPanels(session.userId),
    typeof designId === "string" ? getDesign(designId) : Promise.resolve(null),
  ]);
  const fromDesign = design
    ? { name: design.name, length: design.values.bodyLength, width: design.values.lowerBoutWidth }
    : null;
  return <WoodCalculator key={design?.id ?? "none"} panels={panels} fromDesign={fromDesign} />;
}
