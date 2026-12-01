// Owned security boundary. Do not replace with Payload's unguarded generated route.
import config from '@payload-config'
import { getPayload } from 'payload'
import { verifiedAdminGate } from '../../../../security/adminGate'
import { canonicalPath, emptyReadBody, hasPayloadCredentials, production, publicContentPaths, publicMediaPath, publicRequestHeadersOK, rejection, sameAdminOrigin } from '../../../../security/httpBoundary'
import { admitPublicRead, publicRead } from '../../../../security/publicReads'
import {
  REST_DELETE,
  REST_GET,
  REST_OPTIONS,
  REST_PATCH,
  REST_POST,
  REST_PUT,
} from '@payloadcms/next/routes'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
const rest = { GET: REST_GET(config), POST: REST_POST(config), DELETE: REST_DELETE(config), PATCH: REST_PATCH(config), PUT: REST_PUT(config), OPTIONS: REST_OPTIONS(config) }
type Handler = ReturnType<typeof REST_GET>

function guarded(method: keyof typeof rest): Handler {
  return async (request, context) => {
    const path = canonicalPath(request)
    if (!path) return rejection(400)
    if (['/api/og', '/api/graphql', '/api/graphql-playground'].includes(path) || (production && path === '/api/users/first-register')) return rejection(404)
    if (method === 'GET' && !hasPayloadCredentials(request.headers) && (publicContentPaths.has(path) || publicMediaPath(path))) {
      if (!publicRequestHeadersOK(request) || !emptyReadBody(request)) return rejection(400)
      if (publicContentPaths.has(path)) return publicRead(request, path, () => getPayload({ config }))
      if (new URL(request.url).search || !admitPublicRead(request, true)) return rejection(new URL(request.url).search ? 400 : 429)
      // Serving an existing raster is the sole remaining anonymous built-in REST
      // operation. Strip every credential before Payload constructs its request.
      const headers = new Headers(request.headers)
      for (const name of ['cookie', 'authorization', 'x-amzn-oidc-data', 'x-amzn-oidc-accesstoken', 'x-amzn-oidc-identity']) headers.delete(name)
      return rest.GET(new Request(request, { headers }), context)
    }
    if (!await verifiedAdminGate(request.headers)) return rejection()
    if (!['GET', 'OPTIONS'].includes(method) && !sameAdminOrigin(request.headers)) return rejection()
    const response = await rest[method](request, context)
    const headers = new Headers(response.headers)
    headers.set('Cache-Control', 'private, no-store')
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
  }
}

export const GET = guarded('GET')
export const POST = guarded('POST')
export const DELETE = guarded('DELETE')
export const PATCH = guarded('PATCH')
export const PUT = guarded('PUT')
export const OPTIONS = guarded('OPTIONS')
