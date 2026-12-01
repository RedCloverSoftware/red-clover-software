import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Local destinations only. Network status and heading-slug conventions are not
// stable enough to gate a release, and prose/code examples are not executable tests.
const root = fileURLToPath(new URL('../../', import.meta.url));
const ignored = new Set(['node_modules', '.git', '.next', '.astro', 'dist', 'dist-test', 'cdk.out', '.local', 'coverage', 'playwright-report', 'test-results', '__pycache__']);
async function markdownFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (ignored.has(entry.name) || entry.isSymbolicLink()) continue;
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await markdownFiles(target));
    else if (entry.name.endsWith('.md')) files.push(target);
  }
  return files;
}

const failures = [];
const files = await markdownFiles(root);
let checked = 0;
for (const file of files) {
  const content = await readFile(file, 'utf8');
  let fenced = false;
  for (const [index, line] of content.split('\n').entries()) {
    if (/^\s*(```|~~~)/.test(line)) { fenced = !fenced; continue; }
    if (fenced) continue;
    // Repository docs use ordinary inline Markdown links, optionally angle-wrapped.
    const links = line.matchAll(/\]\((?:<([^>]+)>|([^\s)]+))(?:\s+"[^"]*")?\)/g);
    for (const match of links) {
      const href = match[1] || match[2];
      if (/^(?:[a-z][a-z\d+.-]*:|#|\/\/)/i.test(href)) continue;
      const pathname = decodeURIComponent(href.split(/[?#]/, 1)[0]);
      if (!pathname) continue;
      const target = path.resolve(path.dirname(file), pathname);
      checked++;
      const relative = path.relative(root, target);
      if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
        failures.push(`${path.relative(root, file)}:${index + 1}: link escapes repository: ${href}`);
        continue;
      }
      try { await stat(target); }
      catch { failures.push(`${path.relative(root, file)}:${index + 1}: missing target: ${href}`); }
    }
  }
}
if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Checked ${checked} local links in ${files.length} Markdown files.`);
}
