import { redirect } from "next/navigation";
import { YouScreen } from "@/components/you/YouScreen";
import { SIGN_IN_ROUTE } from "@/lib/routes";
import { getShellSession } from "@/lib/session";
import { sharedAccount } from "@/lib/sharedAccount";
import { sharedPin } from "@/lib/sharedPin";

export default async function YouPage() {
  const session = await getShellSession();
  if (!session) redirect(SIGN_IN_ROUTE);
  // Signing out of a shared account without a PIN would sign straight back in.
  const canSignOut = !sharedAccount() || sharedPin() !== null;
  return <YouScreen email={session.email} role={session.role} canSignOut={canSignOut} />;
}
