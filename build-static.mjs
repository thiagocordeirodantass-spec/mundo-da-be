import { cp, copyFile, mkdir, rm } from 'node:fs/promises';

const output = new URL('./dist/', import.meta.url);
const files = [
  'index.html',
  'app.js',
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
await cp(new URL('./assets/', import.meta.url), new URL('./assets/', output), { recursive: true });

console.log('Site estatico criado em dist/.');
