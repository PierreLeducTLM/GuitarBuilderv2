import { redirect } from "next/navigation";
import { PrintOutputs } from "@/components/designs/print/PrintOutputs";
import { getDesign } from "@/lib/designs/queries";
import { SIGN_IN_ROUTE } from "@/lib/routes";
import { getShellSession } from "@/lib/session";

/**
 * design-outputs: Print Page. The stored design, for its owner or an administrator (the
 * read policies decide); any other design sends the user to the library.
 */
export default async function DesignPrintPage({ params }: PageProps<"/designs/[id]/print">) {
  const [{ id }, session] = await Promise.all([params, getShellSession()]);
  if (!session) redirect(SIGN_IN_ROUTE);
  const design = await getDesign(id);
  if (!design) redirect("/designs");
  return <PrintOutputs design={design} />;
}
