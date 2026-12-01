import assert from 'node:assert/strict';
import test from 'node:test';
import { escapeEmailText, renderContactEmail } from '../src/contact/email.ts';

const input = { name: "José O'Neill", email: "o'brien@example.test", company: "O'Neill & Sons", message: 'We would like a website with clear information.\n\nPlease keep [our link](https://example.test) as ordinary text.', sourcePath: '/services/web-apps', siteOrigin: 'https://example.test' };

test('branded multipart content uses the same normalized enquiry without dynamic links or resources', () => {
  const rendered = renderContactEmail(input);
  assert.equal(rendered.replyTo, input.email);
  assert.match(rendered.html, /RED CLOVER SOFTWARE/);
  assert.match(rendered.html, /background:#601350/);
  assert.match(rendered.html, /O&#39;Neill &amp; Sons/);
  assert.match(rendered.html, /o&#39;brien@example\.test/);
  assert.match(rendered.html, /\[our link\]\(https:\/\/example\.test\)/);
  assert.doesNotMatch(rendered.html, /<(?:script|a|img|iframe|object|form)\b/i);
  assert.match(rendered.text, /O'Neill & Sons/);
  assert.match(rendered.text, /Page: https:\/\/example\.test\/services\/web-apps/);
  assert.ok(rendered.text.includes(input.message));
});

test('final sender boundary independently rejects injected, encoded or header-bearing dynamic data', () => {
  for (const changed of [
    { name: '<img src=x onerror=alert(1)>' },
    { email: 'visitor@example.test\r\nBcc: attacker@example.test' },
    { company: 'Company &#60;script&#62;' },
    { message: 'Please process this <script>alert(1)</script> for our business.' },
    { message: 'Please process this ＄(touch anything) for our business.' },
    { sourcePath: '//attacker.test' }, { sourcePath: '/x/../secret' },
    { sourcePath: '/?secret=anything' }, { siteOrigin: 'https://example.test/path' },
    { siteOrigin: 'https://user:password@example.test' }, { siteOrigin: 'http://example.test' },
    { message: undefined },
  ]) assert.throws(() => renderContactEmail({ ...input, ...changed }), /final validation/);
});

test('text escaping itself is safe even if a future prose policy accepts markup-like text', () => {
  const attacker = '<img src=x onerror="alert(1)"> &lt;script&gt; \'quoted\'';
  const safe = escapeEmailText(attacker);
  assert.equal(safe, '&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp;lt;script&amp;gt; &#39;quoted&#39;');
  assert.doesNotMatch(safe, /[<>]/);
});
