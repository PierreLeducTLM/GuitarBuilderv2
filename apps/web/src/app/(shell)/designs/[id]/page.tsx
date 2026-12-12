import { redirect } from "next/navigation";
import { Designer } from "@/components/designs/Designer";
import { getDesign } from "@/lib/designs/queries";
import { SIGN_IN_ROUTE } from "@/lib/routes";
import { getShellSession } from "@/lib/session";

/**
 * guitar-design: Designer Page and Inaccessible Design Links. A design that does not
 * exist or that the user may not read sends the user to the library, replacing the
 * history entry; an administrator sees another user's design read-only.
 */
export default async function DesignPage({ params }: PageProps<"/designs/[id]">) {
  const [{ id }, session] = await Promise.all([params, getShellSession()]);
  if (!session) redirect(SIGN_IN_ROUTE);
  const design = await getDesign(id);
  if (!design) redirect("/designs");
  return <Designer key={design.id} design={design} readOnly={design.ownerId !== session.userId} />;
}
