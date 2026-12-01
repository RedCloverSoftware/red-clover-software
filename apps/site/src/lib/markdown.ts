import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';
import { publicMediaCrossOrigin, safeImageUrl, safeMarkdownUrl } from './contentUrls';

marked.setOptions({
  gfm: true,
  breaks: true,
});

export function markdownToHtml(markdown: string | null | undefined) {
  const raw = String(marked.parse(markdown || ''));
  return sanitizeHtml(raw, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat([
      'img',
      'h1',
      'h2',
      'h3',
      'h4',
    ]),
    allowedAttributes: {
      a: ['href', 'title', 'target', 'rel'],
      img: ['src', 'alt', 'title', 'width', 'height', 'crossorigin'],
    },
    allowedSchemes: ['https', 'mailto', 'tel'],
    allowedSchemesByTag: { img: ['https'] },
    allowProtocolRelative: false,
    transformTags: {
      h1: 'h2',
      a: (_tag, attributes) => {
        const { href, ...rest } = attributes;
        const safe = href && safeMarkdownUrl(href);
        return { tagName: 'a', attribs: { ...rest, ...(safe ? { href: safe } : {}), ...(attributes.target === '_blank' ? { rel: 'noopener noreferrer' } : {}) } };
      },
      img: (_tag, attributes) => {
        const { src, crossorigin: _crossorigin, ...rest } = attributes;
        const safe = safeImageUrl(src);
        const mode = publicMediaCrossOrigin(safe);
        return { tagName: 'img', attribs: { ...rest, ...(safe ? { src: safe } : {}), ...(mode ? { crossorigin: mode } : {}) } };
      },
    },
  });
}
