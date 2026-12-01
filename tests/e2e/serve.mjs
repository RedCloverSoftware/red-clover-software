import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startFixtureCms } from './fixture-cms.mjs';

const cwd = fileURLToPath(new URL('../../apps/site/', import.meta.url));
const astroDirectory = new URL('../../apps/site/node_modules/astro/', import.meta.url);
const astroPackage = JSON.parse(readFileSync(new URL('package.json', astroDirectory), 'utf8'));
const astroCli = fileURLToPath(new URL(typeof astroPackage.bin === 'string' ? astroPackage.bin : astroPackage.bin.astro, astroDirectory));
const env = {
  ...process.env,
  ASTRO_TELEMETRY_DISABLED: '1',
  CMS_URL: 'http://127.0.0.1:4326',
  PUBLIC_CMS_URL: 'http://127.0.0.1:4326',
  PUBLIC_SITE_URL: 'https://site.example.test',
  PUBLIC_CONTACT_EMAIL: 'hello@example.test',
  PUBLIC_RECAPTCHA_SITE_KEY: 'fixture_public_site_key_123456789',
  PUBLIC_GTM_ID: 'GTM-TEST1234',
  PUBLIC_GA4_MEASUREMENT_ID: 'G-TEST1234',
  CMS_REQUIRED: 'true',
};
const cms = await startFixtureCms();
let child;
let stopping = false;
function stop(signal = 'SIGTERM') {
  if (stopping) return;
  stopping = true;
  child?.kill(signal);
  cms.closeAllConnections();
  cms.close();
}
process.once('SIGTERM', () => stop());
process.once('SIGINT', () => stop('SIGINT'));

function run(args) {
  return new Promise((resolve, reject) => {
    // Use Node directly so signal forwarding does not leave pnpm's children behind.
    child = spawn(process.execPath, [astroCli, ...args, '--config', '../../tests/e2e/astro.config.mjs'], { cwd, env, stdio: 'inherit' });
    child.once('error', reject);
    child.once('exit', (code, signal) => code === 0 || stopping ? resolve() : reject(new Error(`Astro ${args[0]} failed (${code ?? signal})`)));
  });
}
try {
  await run(['build']);
  // Keep Astro 7 in the foreground even when launched from an agent environment.
  if (!stopping) await run(['preview', '--host', '127.0.0.1', '--port', '4325', '--ignore-lock']);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  stop();
}
