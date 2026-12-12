import { redirect } from "next/navigation";
import { PartEditor } from "@/components/parts/PartEditor";
import { getPart, listPanelOptions } from "@/lib/parts/queries";
import { SIGN_IN_ROUTE } from "@/lib/routes";
import { getShellSession } from "@/lib/session";

/**
 * parts-inventory: Part Page and Inaccessible Part Links. A part that does not exist or
 * that is not the user's own sends the user to the library, replacing the history entry.
 */
export default async function PartPage({ params }: PageProps<"/parts/[id]">) {
  const [{ id }, session] = await Promise.all([params, getShellSession()]);
  if (!session) redirect(SIGN_IN_ROUTE);
  const [found, panels] = await Promise.all([getPart(id), listPanelOptions(session.userId)]);
  if (!found || found.part.ownerId !== session.userId) redirect("/parts");
  return <PartEditor key={found.part.id} part={found.part} photos={found.photos} panels={panels} />;
}
