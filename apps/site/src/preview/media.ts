import type { Media, Page } from '../lib/types';
import { mediaIds, populateMedia } from '../../../../packages/content/media.mjs';

export function previewMedia(cmsOrigin: string) {
  const cache = new Map<number, { media: Media; until: number }>();
  const pending = new Map<string, { resolve: (docs: Array<Media & { id: number }>) => void; reject: () => void; timer: ReturnType<typeof setTimeout> }>();
  const receive = (event: MessageEvent) => {
    if (event.source !== window.parent || event.origin !== cmsOrigin || event.data?.type !== 'rc-preview-media-response') return;
    const entry = pending.get(event.data.requestId);
    if (!entry) return;
    pending.delete(event.data.requestId);
    clearTimeout(entry.timer);
    if (event.data.ok === true && Array.isArray(event.data.docs) && event.data.docs.length <= 50) entry.resolve(event.data.docs);
    else entry.reject();
  };
  window.addEventListener('message', receive);
  function request(ids: number[]): Promise<Array<Media & { id: number }>> {
    return new Promise((resolve, reject) => {
      if (window.parent === window) { reject(new Error('Open Live Preview inside the CMS.')); return; }
      const requestId = crypto.randomUUID();
      const fail = () => reject(new Error('Preview images unavailable; save your draft and sign in again if the CMS session expired.'));
      const timer = setTimeout(() => { pending.delete(requestId); fail(); }, 10_000);
      pending.set(requestId, { resolve, reject: fail, timer });
      window.parent.postMessage({ type: 'rc-preview-media-request', requestId, ids }, cmsOrigin);
    });
  }
  return {
    async populate(page: Page): Promise<Page> {
      const ids = mediaIds(page);
      const missing = ids.filter(id => !cache.has(id) || cache.get(id)!.until <= Date.now());
      for (let offset = 0; offset < missing.length; offset += 50) {
        const requested = missing.slice(offset, offset + 50);
        const docs = await request(requested);
        for (const doc of docs) if (doc && Number.isSafeInteger(doc.id) && requested.includes(doc.id)) {
          cache.set(doc.id, { media: doc, until: Date.now() + 5_000 });
        }
        if (requested.some(id => !cache.has(id) || cache.get(id)!.until <= Date.now())) throw new Error('A selected preview image is missing or inaccessible.');
      }
      const result = populateMedia(page, new Map(ids.flatMap(id => cache.has(id) ? [[id, cache.get(id)!.media] as const] : [])));
      while (cache.size > 200) cache.delete(cache.keys().next().value!);
      return result;
    },
    close() {
      window.removeEventListener('message', receive);
      for (const entry of pending.values()) { clearTimeout(entry.timer); entry.reject(); }
      pending.clear();
      cache.clear();
    },
  };
}
