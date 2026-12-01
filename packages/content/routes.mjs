// Shared editorial/build contract. No Node, Payload or browser dependencies.
export function pagePathError(value) {
  if (typeof value !== 'string' || value.length > 240 || !/^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*)?$/.test(value)) {
    return 'Use / or a lowercase path such as /services/example, with letters, digits and hyphens. No query, fragment, dot, space or trailing slash.';
  }
  const reserved = ['api', 'admin', 'assets', 'fonts', 'preview', 'privacy', 'oauth2'];
  if (reserved.includes(value.split('/')[1]) || /^\/(?:work|blog|case-studies)\//.test(value)) {
    return 'This path belongs to a system route or Case Studies. Use a different page path.';
  }
  return undefined;
}

export function studySlugError(value) {
  return typeof value === 'string' && value.length <= 180 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
    ? undefined : 'Use a non-empty lowercase slug with letters, digits and hyphens, up to 180 characters.';
}
