import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const file = process.argv[2];
assert(file, 'Usage: node scripts/inspect-native-pdf.mjs output.pdf');
const requireTool = createRequire(join(process.env.VERIFY_NODE_MODULES ?? resolve('node_modules'), '__verify__.cjs'));
const { createCanvas } = requireTool('@napi-rs/canvas');
const { getDocument } = await import(pathToFileURL(requireTool.resolve('pdfjs-dist/legacy/build/pdf.mjs')).href);
const bytes = new Uint8Array(await readFile(file));
const pdfjsRoot = dirname(requireTool.resolve('pdfjs-dist/package.json'));
const pdf = await getDocument({
  data: bytes,
  cMapUrl: join(pdfjsRoot, 'cmaps') + '/',
  cMapPacked: true,
  standardFontDataUrl: join(pdfjsRoot, 'standard_fonts') + '/',
}).promise;
let text = '';
let finalRedPixels = 0;
assert(pdf.numPages > 1, 'The long document was not paginated');
for (let number = 1; number <= pdf.numPages; number++) {
  const page = await pdf.getPage(number);
  const viewport = page.getViewport({ scale: 0.6 });
  assert(Math.abs(page.view[2] - page.view[0] - 595.28) < 2, 'Page width is not A4');
  assert(Math.abs(page.view[3] - page.view[1] - 841.89) < 2, 'Page height is not A4');
  text += (await page.getTextContent()).items.map(item => item.str ?? '').join(' ') + '\n';
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  const context = canvas.getContext('2d');
  await page.render({ canvasContext: context, viewport, canvas }).promise;
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  let darkPixels = 0;
  let redPixels = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (Math.min(data[i], data[i + 1], data[i + 2]) < 160) darkPixels++;
    if (data[i] > 160 && data[i + 1] < 100 && data[i + 2] < 100) redPixels++;
  }
  assert(darkPixels > 20, `Native PDF page ${number} is blank`);
  if (number === pdf.numPages) finalRedPixels = redPixels;
  if (number === 1 || number === pdf.numPages) {
    await writeFile(`${file}.page-${number}.png`, canvas.toBuffer('image/png'));
  }
}
await writeFile(`${file}.txt`, text);
text = text.replace(/\s+/g, ' ');
assert(text.includes('Large document START'), 'The first heading is missing');
assert(text.includes('Large document END'), 'The final heading is missing');
assert(text.includes('Start') && text.includes('Finish'), 'Mermaid labels are missing');
assert(text.includes('한글 본문 확인'), 'Korean text is missing');
assert.equal((text.match(/\bColumn\b/g) ?? []).length, 90, 'Some tables are missing');
for (let i = 0; i < 90; i++) assert(text.includes(`code-${i} <literal>`), `Code block ${i} is missing`);
assert(finalRedPixels > 100, 'The final SVG marker is missing');
assert(!text.includes('Split View'), 'Editor UI was printed');
await pdf.destroy();
console.log(`PASS: ${pdf.numPages} A4 pages; all code blocks, Mermaid labels, and final SVG preserved; text is searchable.`);
