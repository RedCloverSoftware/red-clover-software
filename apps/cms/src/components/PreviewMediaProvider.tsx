'use client';

import { useEffect, type ReactNode } from 'react';
import { readPreviewMedia } from '../actions/admin';

export function PreviewMediaProvider({ children, siteOrigin }: { children: ReactNode; siteOrigin: string }) {
  useEffect(() => {
    let active = 0;
    const receive = async (event: MessageEvent) => {
      if (event.origin !== siteOrigin || event.data?.type !== 'rc-preview-media-request') return;
      // Only the actual CMS-owned preview iframe can ask for image metadata.
      const frame = Array.from(document.querySelectorAll('iframe')).find(candidate => {
        if (candidate.contentWindow !== event.source) return false;
        try { const url = new URL(candidate.src); return url.origin === siteOrigin && url.searchParams.get('livePreview') === '1'; }
        catch { return false; }
      });
      const target = frame?.contentWindow;
      const { requestId, ids } = event.data;
      if (!target || typeof requestId !== 'string' || !/^[a-z0-9-]{1,64}$/.test(requestId) || !Array.isArray(ids) || ids.length > 50 || ids.some(id => !Number.isSafeInteger(id) || id < 1)) return;
      const reply = (docs: unknown[], ok: boolean) => target.postMessage({ type: 'rc-preview-media-response', requestId, docs, ok }, siteOrigin);
      if (active >= 2) { reply([], false); return; }
      active++;
      try { reply(await readPreviewMedia(ids), true); }
      catch { reply([], false); }
      finally { active--; }
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [siteOrigin]);
  return children;
}
