import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const children = [];
let stopping = false;

function stop(exitCode = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode !== null || !child.pid) continue;
    try {
      if (process.platform === 'win32') child.kill('SIGTERM');
      else process.kill(-child.pid, 'SIGTERM');
    } catch (error) {
      if (error.code !== 'ESRCH') console.error(error);
    }
  }
  process.exitCode = exitCode;
}

function start(name, script) {
  const child = spawn(process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm', [script], {
    cwd: root,
    stdio: 'inherit',
    detached: process.platform !== 'win32',
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' },
  });
  children.push(child);
  child.on('error', (error) => { console.error(`Could not start ${name}:`, error); stop(1); });
  child.on('exit', (code) => {
    if (!stopping) {
      console.error(`${name} stopped with exit code ${code ?? 'unknown'}.`);
      stop(code || 1);
    }
  });
  return child;
}

process.on('SIGINT', () => stop(130));
process.on('SIGTERM', () => stop(143));

const cms = start('Payload', 'dev:cms');
let ready = false;
for (let attempt = 0; attempt < 120 && !stopping; attempt++) {
  try {
    const response = await fetch('http://127.0.0.1:3000/api/health', { signal: AbortSignal.timeout(1500) });
    if (response.ok) { ready = true; break; }
  } catch { /* The CMS is still starting. */ }
  if (cms.exitCode !== null) break;
  await delay(1000);
}

if (!ready && !stopping) {
  console.error('Payload did not become healthy at http://127.0.0.1:3000. Check PostgreSQL and apps/cms/.env.');
  stop(1);
}
if (ready && !stopping) {
  console.log('Payload is healthy. Starting Astro at http://127.0.0.1:4321.');
  start('Astro', 'dev:site');
}
