// Upload fields in our content model. Relationship IDs elsewhere (e.g. pages)
// must never be interpreted as media IDs merely because they are numbers.
const uploads = new Set(['leadImage', 'shareImage', 'clientLogo', 'heroImage', 'image', 'photo', 'sheet']);
function mediaId(value) {
  const candidate = value && typeof value === 'object' ? value.id : value;
  const number = typeof candidate === 'string' && /^[1-9]\d*$/.test(candidate) ? Number(candidate) : candidate;
  return Number.isSafeInteger(number) && number > 0 ? number : undefined;
}
export function mediaIds(value) {
  const ids = new Set();
  function visit(node, field = '') {
    if (uploads.has(field)) { const id = mediaId(node); if (id !== undefined) ids.add(id); return; }
    if (Array.isArray(node)) { for (const child of node) visit(child); }
    else if (node && typeof node === 'object') for (const [key, child] of Object.entries(node)) visit(child, key);
  }
  visit(value);
  return [...ids];
}
export function populateMedia(value, media) {
  function visit(node, field = '') {
    if (uploads.has(field)) { const id = mediaId(node); return id === undefined ? node : media.get(id) || node; }
    if (Array.isArray(node)) return node.map(child => visit(child));
    if (node && typeof node === 'object') return Object.fromEntries(Object.entries(node).map(([key, child]) => [key, visit(child, key)]));
    return node;
  }
  return visit(value);
}
