// SES requires one plain mailbox here, never a display-name/header expression.
export function contactEmail(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 254 || /[\s\x00-\x1f\x7f]/.test(value)) return false;
  const parts = value.split('@');
  if (parts.length !== 2 || parts[0].length < 1 || parts[0].length > 64 || parts[0].startsWith('.') || parts[0].endsWith('.') || parts[0].includes('..')) return false;
  return /^[A-Za-z0-9.!#$%&'*+\/=?^_`{|}~-]+$/.test(parts[0]) &&
    parts[1].split('.').length > 1 && parts[1].split('.').every(label => /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label));
}

// A deliberately conservative plain-prose policy, not a language detector or
// injection security boundary. Never execute, interpolate into HTML, or parse
// accepted content as a command. The email renderer also escapes every HTML
// text insertion; these rejection patterns are not the escaping boundary.
const codePatterns = [
  /[<>{}`\\]/u,
  /(?:javascript|vbscript|data|file)\s*:/iu,
  /(?:%[0-9a-f]{2}|&#(?:x[0-9a-f]+|\d+);|&(?:lt|gt|quot|apos|amp);)/iu,
  /\$\s*\(|\[\[|\]\]|(?:\|\||&&|=>|:=)/u,
  /\b(?:eval|exec|system|assert|alert|prompt|fetch|setTimeout|setInterval|require|import)\s*\(/iu,
  /\b(?:document|window|process|globalThis)\s*\.[\p{L}_$]/iu,
  /\b(?:select\s+(?:\*|[\w., ]{1,80})\s+from\s+[\w.]+\s+(?:where|limit|join|order\s+by)|union\s+(?:all\s+)?select|insert\s+into|delete\s+from|drop\s+(?:table|database)|update\s+[\w.]+\s+set)\b/iu,
  /(?:^|[\s;'"(])(?:or|and)\s+(?:\d+\s*=\s*\d+|'[^'\r\n]{0,40}'\s*=\s*'[^'\r\n]{0,40}')/iu,
  /\bselect\s+\*\s+from\b/iu,
  /\b[\p{L}_$][\p{L}\p{N}_$]*\(\s*\)/u,
  /\b(?:const|let|var)\s+[\p{L}_$][\p{L}\p{N}_$]*\s*=/iu,
  /\b(?:function\s*[\p{L}_$]*\s*\(|(?:class|def)\s+[\p{L}_$][\p{L}\p{N}_$]*\s*[:(])/iu,
  /(?:^|\n)\s*(?:sudo\s+)?(?:curl|wget|chmod|chown|rm|nc|ncat)\s+(?:[-/]|https?:|\d)/imu,
  /(?:^|\n)\s*(?:sudo\s+)?(?:bash|sh|powershell|cmd|python\d?|node|php)\s+(?:-|[./]|[\w.-]+\.(?:sh|ps1|py|js|mjs|php)\b)/imu,
  /(?:^|\n)\s*(?:npm|pnpm|yarn|pip\d?)\s+(?:install|add|exec|run|dlx)\b/imu,
  /(?:-----BEGIN [A-Z ]+-----|\b(?:AKIA|ASIA)[A-Z0-9]{16}\b|\beyJ[A-Za-z0-9_-]{12,}\.)/u,
];

function suspiciousToken(value: string): boolean {
  if (/(.)\1{7,}/u.test(value) || /([a-z0-9]{2,8})\1{4,}/iu.test(value)) return true;
  // Long identifiers, hex/base64 and mixed random-looking strings are not prose.
  // Keep normal short acronyms, numbers, ordinary URLs and technology names.
  for (const token of value.match(/[\p{L}\p{N}_+\/=.-]+/gu) || []) {
    if (/^[a-f0-9]{24,}$/iu.test(token)) return true;
    if (/^[A-Za-z0-9_+\/=.-]{40,}$/u.test(token)) return true;
    if (/^[A-Za-z0-9_+\/=-]{16,}$/u.test(token) && /[A-Za-z]/u.test(token) && /\d/u.test(token)) return true;
    if (/[A-Za-z]{33,}/u.test(token) || /[bcdfghjklmnpqrstvwxz]{9,}/iu.test(token)) return true;
    if (/^[a-z]{6,}$/iu.test(token) && !/[aeiouy]/iu.test(token) && !/^[A-Z]{1,10}$/u.test(token)) return true;
  }
  return false;
}

/** Returns normalized prose, or undefined without retaining rejected content. */
export function contactProse(value: string, field: 'name' | 'company' | 'message'): string | undefined {
  const max = field === 'message' ? 6000 : field === 'name' ? 100 : 150;
  if (value.length > max || /[\p{Cs}\p{Cf}\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\ufffd]/u.test(value)) return undefined;
  // Compatibility normalization closes full-width code/escape disguises.
  // Remove padding/extra spaces; preserve the substance and paragraph breaks.
  const normalized = value.normalize('NFKC').replace(/\r\n?|[\u2028\u2029]/g, '\n').replace(/[\t\p{Zs}]+/gu, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (normalized.length > max || (field !== 'message' && /\n/u.test(normalized))) return undefined;
  if (!normalized) return field === 'company' ? '' : undefined;
  if (!/\p{L}/u.test(normalized) || codePatterns.some(pattern => pattern.test(normalized)) || suspiciousToken(normalized)) return undefined;
  if (field !== 'message') {
    // Human names/company labels can contain accented/non-Latin letters and
    // normal business punctuation, but cannot carry expression syntax.
    if (!/^[\p{L}\p{M}\p{N} &'’.,()\-/+]+$/u.test(normalized)) return undefined;
    return normalized;
  }
  if (normalized.length < 20) return undefined;
  const letters = normalized.match(/\p{L}/gu) || [];
  const visible = normalized.replace(/\s/gu, '').length;
  if (letters.length < 12 || letters.length / visible < 0.45) return undefined;
  const words = normalized.match(/[\p{L}\p{M}]+/gu) || [];
  // Do not require spaces in languages commonly written without them.
  const unspacedLetters = normalized.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/gu) || [];
  if (words.length < 4 && unspacedLetters.length < 12) return undefined;
  if (words.length >= 8 && new Set(words.map(word => word.toLocaleLowerCase('en-US'))).size < 3) return undefined;
  return normalized;
}

/** Only a local public path may identify an enquiry's source; no query/fragment or traversal. */
export function contactSourcePath(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  try {
    const decoded = decodeURIComponent(value);
    return decoded.length <= 300 && /^\/[\p{L}\p{M}\p{N}_~./-]*$/u.test(decoded) && !decoded.includes('//') && !decoded.split('/').some(segment => segment === '.' || segment === '..') ? decoded : undefined;
  } catch { return undefined; }
}
