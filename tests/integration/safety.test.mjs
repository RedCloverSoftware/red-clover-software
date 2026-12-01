import assert from 'node:assert/strict';
import test from 'node:test';
import { testDatabaseURL } from './database.mjs';

const disposable = {
  TEST_DATABASE_URL: 'postgres://payload:payload@127.0.0.1:5432/red_clover_test',
  TEST_DATABASE_RESET: 'red_clover_test',
};

test('the database suite requires an explicitly named disposable target', () => {
  assert.equal(testDatabaseURL(disposable), disposable.TEST_DATABASE_URL);
  assert.throws(() => testDatabaseURL({ DATABASE_URL: disposable.TEST_DATABASE_URL, TEST_DATABASE_RESET: 'red_clover_test' }));
  assert.throws(() => testDatabaseURL({ TEST_DATABASE_URL: disposable.TEST_DATABASE_URL }));
  for (const url of [
    'postgres://payload:payload@production.example.test:5432/red_clover_test',
    'postgres://payload:payload@127.0.0.1:5432/payload',
    'postgres://admin:password@127.0.0.1:5432/red_clover_test',
    'postgres://payload:payload@127.0.0.1:5432/red_clover_test?host=production.example.test',
    'postgres://payload:payload@127.0.0.1:5432/red_clover_test#ignored',
    'https://payload:payload@127.0.0.1:5432/red_clover_test',
  ]) assert.throws(() => testDatabaseURL({ ...disposable, TEST_DATABASE_URL: url }), url);
});
