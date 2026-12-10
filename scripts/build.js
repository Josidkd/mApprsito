import { build as bundle } from 'esbuild';
import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
export const PUBLIC_FILES = ['index.html', 'favicon.svg', 'assets/app.js', 'assets/app.css'];
export async function build({ mode = 'firebase', outdir = 'dist' } = {}) {
  if (!['demo', 'firebase', 'emulator'].includes(mode)) throw new Error('Modo de build no válido.');
  const output = resolve(outdir);
  await mkdir(resolve(output, 'assets'), { recursive: true });
  await bundle({ entryPoints: ['src/app.js'], bundle: true, outfile: resolve(output, 'assets/app.js'), format: 'esm', target: ['chrome100'], minify: true, loader: { '.webp': 'dataurl' }, define: { __MARSITO_MODE__: JSON.stringify(mode) }, legalComments: 'none' });
  const hashes = {};
  let html = await readFile('index.html', 'utf8');
  for (const file of ['assets/app.js', 'assets/app.css']) {
    hashes[file] = createHash('sha256').update(await readFile(resolve(output, file))).digest('hex');
    html = html.replace(`/${file}`, `/${file}?v=${hashes[file]}`);
  }
  await copyFile('favicon.svg', resolve(output, 'favicon.svg'));
  hashes['favicon.svg'] = createHash('sha256').update(await readFile(resolve(output, 'favicon.svg'))).digest('hex');
  html = html.replace('/favicon.svg', `/favicon.svg?v=${hashes['favicon.svg']}`);
  await writeFile(resolve(output, 'index.html'), html);
  hashes['index.html'] = createHash('sha256').update(await readFile(resolve(output, 'index.html'))).digest('hex');
  await writeFile(resolve(output, 'build-info.json'), JSON.stringify({ mode, projectId: mode === 'emulator' ? 'demo-marsito-beta' : mode === 'firebase' ? 'marsito-beta' : null, hashes }));
  return output;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const mode = process.argv[2] || 'firebase';
  await build({ mode, outdir: process.argv[3] || (mode === 'demo' ? 'dist-demo' : mode === 'emulator' ? 'dist-emulator' : 'dist') });
}
