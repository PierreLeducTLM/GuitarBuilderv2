import { redirect } from "next/navigation";
import { DesignsLibrary } from "@/components/designs/DesignsLibrary";
import { listOwnDesigns } from "@/lib/designs/queries";
import { SIGN_IN_ROUTE } from "@/lib/routes";
import { getShellSession } from "@/lib/session";

/** guitar-design: Designs Library Access. */
export default async function DesignsPage() {
  const session = await getShellSession();
  if (!session) redirect(SIGN_IN_ROUTE);
  return <DesignsLibrary designs={await listOwnDesigns(session.userId)} />;
}
