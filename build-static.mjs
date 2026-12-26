import { cp, copyFile, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const output = new URL('./dist/', import.meta.url);
const files = [
  'index.html',
  'app.js',
  'extras.js',
  'extras.css',
  'mar.js',
  'estante.bundle.js',
  'oceano.bundle.js',
  'mergulho.js',
  'mergulho.css',
  'celular.css',
  'escrever.js',
  'escrever.css',
  'vida.js',
  'vida.css',
  'sw.js',
  'manifest.webmanifest',
  'reforma-industria.js',
  'vercel-blob-client.js',
  'world.bundle.js',
  'pdf-reader.bundle.js',
  'pdf.worker.min.mjs',
  'styles.css',
  'editorial.css',
  'reader.css',
  'bookmark.css',
  'bookmark-art.css',
  'themes.css',
  'gallery.css',
  'exhibit.css',
  'open-catalog.json'
];

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await Promise.all(files.map(file => copyFile(new URL(file, import.meta.url), new URL(file, output))));
const personalPortraits = fileURLToPath(new URL('./assets/about-be', import.meta.url));
await cp(new URL('./assets/', import.meta.url), new URL('./assets/', output), {
  recursive: true,
  filter: source => source !== personalPortraits,
});

console.log('Site estatico criado em dist/.');
