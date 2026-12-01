/** Return an editor-facing error for malformed paths or namespaces owned by system/study routes; undefined means valid. */
export function pagePathError(value: unknown): string | undefined;
/** Validate one lowercase URL segment (no slash/query/fragment); undefined means valid. */
export function studySlugError(value: unknown): string | undefined;
