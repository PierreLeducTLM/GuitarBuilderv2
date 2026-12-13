import { redirect } from "next/navigation";
import { Designer } from "@/components/designs/Designer";
import { getDesign } from "@/lib/designs/queries";
import { listTrimParts, listWoodParts } from "@/lib/parts/queries";
import { SIGN_IN_ROUTE } from "@/lib/routes";
import { getShellSession } from "@/lib/session";

/**
 * guitar-design: Designer Page and Inaccessible Design Links. A design that does not
 * exist or that the user may not read sends the user to the library, replacing the
 * history entry; an administrator sees another user's design read-only, without woods,
 * rosette or pickguard.
 */
export default async function DesignPage({ params }: PageProps<"/designs/[id]">) {
  const [{ id }, session] = await Promise.all([params, getShellSession()]);
  if (!session) redirect(SIGN_IN_ROUTE);
  const design = await getDesign(id);
  if (!design) redirect("/designs");
  const readOnly = design.ownerId !== session.userId;
  // Parts are private: only the owner's own parts are offered (design-woods: Woods Section).
  const [parts, trimParts] = readOnly
    ? [[], []]
    : await Promise.all([listWoodParts(session.userId), listTrimParts(session.userId)]);
  return (
    <Designer
      key={design.id}
      design={design}
      parts={parts}
      trimParts={trimParts}
      readOnly={readOnly}
    />
  );
}
