import { LogoutButton } from '../../../../components/LogoutButton';
import { requireAdminGate } from '../../../../security/requireAdminGate';

export const dynamic = 'force-dynamic';
export default async function SignOutPage() {
  await requireAdminGate();
  return <main><h1>Sign out</h1><p>Save your changes before ending this browser session.</p><LogoutButton /></main>;
}
