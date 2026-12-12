import { redirect } from "next/navigation";
import { PartsLibrary } from "@/components/parts/PartsLibrary";
import { listOwnParts } from "@/lib/parts/queries";
import { SIGN_IN_ROUTE } from "@/lib/routes";
import { getShellSession } from "@/lib/session";

/** parts-inventory: Parts Library. Only the signed-in user's own parts are listed. */
export default async function PartsPage() {
  const session = await getShellSession();
  if (!session) redirect(SIGN_IN_ROUTE);
  return <PartsLibrary parts={await listOwnParts(session.userId)} />;
}
