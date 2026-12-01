import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { canonicalPath, emptyReadBody, publicRequestHeadersOK, rejection } from '../../../../security/httpBoundary'

export const dynamic = 'force-dynamic'

let result: { ok: boolean; until: number } | undefined
let pending: Promise<boolean> | undefined

export async function GET(request: Request) {
  if (canonicalPath(request) !== '/api/health' || new URL(request.url).search || !publicRequestHeadersOK(request) || !emptyReadBody(request)) return rejection(400)
  try {
    if (!result || result.until <= Date.now()) {
      pending ??= (async () => {
        try {
          const payload = await getPayload({ config })
          await payload.find({ collection: 'pages', limit: 1, depth: 0, pagination: false, overrideAccess: false, user: null, draft: false, select: { title: true } })
          return true
        } catch { return false }
      })()
      try { result = { ok: await pending, until: Date.now() + 5_000 } } finally { pending = undefined }
    }
    return NextResponse.json({ ok: result.ok }, { status: result.ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ ok: false }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
