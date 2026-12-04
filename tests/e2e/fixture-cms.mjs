import { createServer } from 'node:http';

// These documents exercise both authored and empty layouts. They are synthetic,
// never a content export, and deliberately include unpublished canaries.
const pages = [
  { id: 1, title: 'Fixture home', pathname: '/', _status: 'published', layoutVersion: 2, headline: 'Precision software.', sections: [{ id: 'selected', blockType: 'gallery' }] },
  { id: 2, title: 'Contact the fixture studio', pathname: '/contact-us', _status: 'published', layoutVersion: 2, sections: [
    { id: 'direct', blockType: 'callout', heading: 'Direct email', label: '{{email}}', href: 'mailto:{{email}}' },
    { id: 'contact', blockType: 'contactForm', heading: 'Tell us about your project.', submitLabel: 'Send message' },
  ] },
  { id: 3, title: 'Empty authored page', pathname: '/empty-authored', _status: 'published', layoutVersion: 2, sections: [], leadImage: { url: '/api/media/file/fixture.png', alt: 'Synthetic fixture image' }, modules: { studio: { heading: 'DELETED_LEGACY_CANARY' } } },
  { id: 4, title: 'DRAFT_PAGE_CANARY', pathname: '/draft-canary', _status: 'draft', layoutVersion: 2, sections: [] },
  { id: 5, title: 'Fixture portfolio', pathname: '/work', _status: 'published', layoutVersion: 2, sections: [
    { id: 'portfolio', blockType: 'gallery', gallery: { mode: 'inherit' } },
  ] },
];
const studies = [
  { id: 1, title: 'A published fixture story', slug: 'fixture-story', legacyPostSlug: 'old-fixture-story', status: 'published', summary: 'Synthetic published content for browser regression checks.', nameWithheld: true, clientName: 'PRIVATE_CLIENT_CANARY', clientLogo: { url: 'https://private-client.invalid/logo.png', alt: 'PRIVATE_LOGO_CANARY' }, layoutVersion: 2, sections: [{ id: 'brief', blockType: 'prose', heading: 'The project', body: 'An authored **case study** with a [contact link](/contact-us).' }] },
  { id: 2, title: 'DRAFT_STUDY_CANARY', slug: 'draft-study-canary', status: 'draft', summary: 'Never publish this fixture.' },
];

/** Public HTTP stand-in only. CMS authorization and SQL are tested separately. */
export function startFixtureCms(port = 4326) {
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1:4326');
    const json = (body, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify(body)); };
    if (req.method !== 'GET') return json({ ok: false, message: 'Fixture CMS never sends mail. The browser test must intercept contact requests.' }, 501);
    if (url.pathname === '/api/media/file/fixture.png') {
      res.writeHead(200, { 'Content-Type': 'image/png', 'Access-Control-Allow-Origin': '*' });
      return res.end(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWQAAAABJRU5ErkJggg==', 'base64'));
    }
    if (url.pathname === '/api/globals/site-settings') return json({ contactEmail: 'frontdesk@fixture-portfolio-studio.example.test', location: 'Fixture studio' });
    if (url.pathname === '/api/globals/header' || url.pathname === '/api/globals/footer') return json({});
    if (url.pathname === '/api/pages' || url.pathname === '/api/case-studies') {
      const isPages = url.pathname === '/api/pages';
      const statusField = isPages ? '_status' : 'status';
      // Reject unexpected query widening instead of silently serving friendly data.
      if (url.searchParams.get(`where[${statusField}][equals]`) !== 'published') return json({ error: 'Published-only query is required' }, 400);
      const records = (isPages ? pages : studies).filter(doc => doc[statusField] === 'published');
      const page = Number(url.searchParams.get('page') || 1);
      if (!Number.isSafeInteger(page) || page < 1) return json({ error: 'Bad page' }, 400);
      // Deliberately paginate below the requested limit so builds must follow nextPage.
      const size = 2;
      const hasNextPage = page * size < records.length;
      return json({ docs: records.slice((page - 1) * size, page * size), hasNextPage, nextPage: hasNextPage ? page + 1 : null });
    }
    return json({ error: `Unexpected fixture request: ${url.pathname}` }, 404);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}
