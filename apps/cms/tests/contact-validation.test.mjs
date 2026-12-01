import assert from 'node:assert/strict';
import test from 'node:test';
import { contactEmail, contactProse } from '../src/contact/validation.ts';

test('mailboxes allow ordinary addresses but never additional recipients or headers', () => {
  for (const address of ['liam+website@example.test', "o'brien@example.test"]) assert.equal(contactEmail(address), true);
  for (const address of ['Liam <liam@example.test>', 'a@example.test,b@example.test', 'a@example.test\r\nBcc: other@example.test', '.a@example.test', 'a..b@example.test', 'a@-example.test', 'a@localhost', `${'a'.repeat(65)}@example.test`]) {
    assert.equal(contactEmail(address), false, address);
  }
});

test('plain prose keeps accents, non-Latin names, ordinary URLs and paragraphs', () => {
  assert.equal(contactProse('  José  O’Neill  ', 'name'), 'José O’Neill');
  assert.equal(contactProse('山田 太郎', 'name'), '山田 太郎');
  assert.equal(contactProse('  ', 'company'), '');
  const prose = 'We need help improving our website.\n\nThe current address is https://example.test.';
  assert.equal(contactProse(prose, 'message'), prose);
  const japanese = '私たちの会社のウェブサイトの改善について相談したいと思います。';
  assert.equal(contactProse(japanese, 'message'), japanese);
});

test('the declared prose policy rejects code, encoded markup, secrets and invisible controls', () => {
  for (const value of [
    'Please inspect <script>alert(1)</script> on our website.',
    'Please inspect ＜script＞ on our website.',
    'Please inspect %3Cscript%3E on our website.',
    'Please inspect javascript:alert on our website.',
    'Please review our website.\ncurl https://example.test',
    'Please inspect this token AKIA1234567890ABCDEF for our website.',
    'Please help with our invisible\u200b website text.',
  ]) assert.equal(contactProse(value, 'message'), undefined, value);
  assert.equal(contactProse('Line one\nLine two', 'name'), undefined);
  assert.equal(contactProse('x'.repeat(6001), 'message'), undefined);
  assert.equal(contactProse('Too short.', 'message'), undefined);
});
