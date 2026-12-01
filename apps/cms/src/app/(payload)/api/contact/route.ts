import { getPayload } from 'payload';
import config from '@payload-config';
import { contactOptions, handleContact } from '../../../../contact/handler';
import { canonicalPath, publicRequestHeadersOK, rejection } from '../../../../security/httpBoundary';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export function OPTIONS(request: Request) {
  return canonicalPath(request) === '/api/contact' && publicRequestHeadersOK(request) ? contactOptions(request) : rejection(400);
}
export function POST(request: Request) {
  if (canonicalPath(request) !== '/api/contact' || !publicRequestHeadersOK(request)) return rejection(400);
  return handleContact(request, () => getPayload({ config }));
}
