// Builds dist/ from public/: copies all files, stamps the app version and generates the service worker
// with a content hash per file. The service worker then downloads only files that actually changed.
import { createHash } from 'node:crypto';
import { cp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const src = join(root, 'public');
const out = join(root, 'dist');
const NOT_CACHED = new Set(['/_headers', '/sw.js']);

const hash = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 12);

async function files(dir) {
  const list = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) list.push(...(await files(p)));
    else list.push(p);
  }
  return list;
}

async function manifest() {
  const m = {};
  for (const f of await files(out)) {
    const path = `/${relative(out, f)}`;
    if (!NOT_CACHED.has(path)) m[path] = hash(await readFile(f));
  }
  return Object.fromEntries(Object.entries(m).sort(([a], [b]) => a.localeCompare(b)));
}

await rm(out, { recursive: true, force: true });
await cp(src, out, { recursive: true });

const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const build = hash(JSON.stringify(await manifest())).slice(0, 7);
const version = `${pkg.version} (${build})`;
await writeFile(join(out, 'js/version.js'), `export const VERSION = ${JSON.stringify(version)};\n`);

const files_ = await manifest();
const sw = (await readFile(join(root, 'scripts/sw.template.js'), 'utf8'))
  .replace('__VERSION__', JSON.stringify(build))
  .replace('__FILES__', JSON.stringify(files_, null, 2));
await writeFile(join(out, 'sw.js'), sw);
console.log(`dist/ built, version ${version}, ${Object.keys(files_).length} files`);
