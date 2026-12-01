import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { verifiedAdminGate } from './adminGate';
import { sameAdminOrigin } from './httpBoundary';

// Recheck at every executable admin/RSC entry point. Proxy alone is not auth.
export async function requireAdminGate(mutation = false): Promise<void> {
  const incoming = new Headers(await headers());
  if (!await verifiedAdminGate(incoming) || (mutation && !sameAdminOrigin(incoming))) notFound();
}
