import { readdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

const root = new URL('../../dist/', import.meta.url);
const files = [];

async function visit(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await visit(path);
    else files.push(path);
  }
}

await visit(root.pathname);
if (!files.some(path => path.endsWith('/index.html'))) throw new Error('Cloud build is missing dist/index.html');
const pdfs = files.filter(path => extname(path).toLowerCase() === '.pdf');
if (pdfs.length) throw new Error(`Source PDFs must not be deployed: ${pdfs.join(', ')}`);
const html = await readFile(join(root.pathname, 'index.html'), 'utf8');
if (!html.includes('<canvas id="scene"')) throw new Error('Expected the self-contained hospital walkthrough in dist/index.html');
console.log(`Cloudflare output verified: ${files.length} asset(s), no blueprint PDFs.`);
