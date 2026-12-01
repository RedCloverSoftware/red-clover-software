import assert from 'node:assert/strict';
import test from 'node:test';
import { markdownToHtml } from '../../apps/site/src/lib/markdown';

test('authored Markdown stays useful while executable HTML, unsafe URLs and event handlers are removed', () => {
  const html = markdownToHtml('# Authored heading\n\n**Keep emphasis** [Contact](/contact-us)\n\n<script>alert(1)</script><iframe src="https://evil.test"></iframe><img src="javascript:alert(1)" onerror="alert(1)"><a href="javascript:alert(1)" onclick="alert(1)">Bad</a><img src="//evil.test/track">');
  assert.match(html, /<h2>Authored heading<\/h2>/);
  assert.match(html, /<strong>Keep emphasis<\/strong>/);
  assert.match(html, /href="\/contact-us"/);
  assert.doesNotMatch(html, /<h1|<script|<iframe|javascript:|onerror|onclick|evil\.test/);
});

test('new-window links are safe and arbitrary crossorigin attributes cannot be authored', () => {
  const html = markdownToHtml('<a href="https://example.test" target="_blank" rel="opener">Read</a><img src="https://images.example.test/a.webp" alt="Descriptive" crossorigin="use-credentials">');
  assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, /alt="Descriptive"/);
  assert.doesNotMatch(html, /crossorigin|use-credentials/);
});
