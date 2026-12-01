import type { Media } from './types.js';
/** Collect unique IDs only from known upload fields, never other numeric relationships. */
export function mediaIds(value: unknown): number[];
/** Copy a content tree and resolve known upload relationships; unresolved IDs are preserved. */
export function populateMedia<T>(value: T, media: ReadonlyMap<number, Media>): T;
