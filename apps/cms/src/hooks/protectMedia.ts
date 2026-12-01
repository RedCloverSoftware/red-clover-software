import { APIError, type CollectionBeforeDeleteHook } from 'payload';
import { mediaIds } from '../../../../packages/content/media.mjs';

export const protectMedia: CollectionBeforeDeleteHook = async ({ id, req }) => {
  if (process.env.NODE_ENV !== 'production') return;
  const referenced = (value: unknown) => mediaIds(value).includes(Number(id));
  const deny = () => { throw new APIError('This image is used by content or a saved Page version. Keep it for the published site and recovery, or remove its references before retiring it.', 409); };
  // Include both published documents and current drafts. A draft can differ
  // from the version currently embedded in static HTML.
  for (const collection of ['pages', 'case-studies'] as const) {
    for (const draft of collection === 'pages' ? [false, true] : [false]) {
      for (let page = 1; page <= 10; page++) {
        const result = await req.payload.find({ collection, draft, req, overrideAccess: false, depth: 0, sort: 'id', limit: 100, page });
        if (referenced(result.docs)) deny();
        if (!result.hasNextPage) break;
        if (page === 10) throw new APIError('Media retirement needs a larger content inventory. No image was deleted.', 409);
      }
    }
  }
  for (const slug of ['header', 'footer', 'site-settings'] as const) {
    if (referenced(await req.payload.findGlobal({ slug, req, overrideAccess: false, depth: 0 }))) deny();
  }
  for (let page = 1; page <= 10; page++) {
    const result = await req.payload.findVersions({ collection: 'pages', req, overrideAccess: false, depth: 0, sort: 'id', limit: 100, page });
    if (referenced(result.docs)) deny();
    if (!result.hasNextPage) break;
    if (page === 10) throw new APIError('Media retirement needs a larger version inventory. No image was deleted.', 409);
  }
};
