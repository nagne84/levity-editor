// Run with Node.js, Playwright, pdfjs-dist and @napi-rs/canvas installed.
// VERIFY_NODE_MODULES may point to an existing directory containing those packages.
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const root = resolve(import.meta.dirname, '..');
const requireTool = createRequire(join(process.env.VERIFY_NODE_MODULES ?? join(root, 'node_modules'), '__verify__.cjs'));
const { chromium } = requireTool('playwright');
const { createCanvas } = requireTool('@napi-rs/canvas');
const { getDocument } = await import(pathToFileURL(requireTool.resolve('pdfjs-dist/legacy/build/pdf.mjs')).href);
const output = await mkdtemp(join(tmpdir(), 'levity-markdown-'));
console.log(`Artifacts: ${output}`);

const [app, worker] = await Promise.all(['src/main.ts', 'src/markdown_worker.ts'].map(entry => build({
  entryPoints: [join(root, entry)], bundle: true, write: false, format: 'esm', target: 'es2022',
})));
const css = await readFile(join(root, 'src/styles.css'), 'utf8');
const html = (await readFile(join(root, 'index.html'), 'utf8'))
  .replace(/<link[^>]+(?:fonts\.googleapis|fonts\.gstatic)[^>]*>/g, '');
const markdown = '# Large document START\n\n```mermaid\nflowchart LR\n A[Start]-->B[Finish]\n```\n\n' +
  Array.from({ length: 90 }, (_, i) => `## Section ${i}\n\n` +
    `This is section ${i}. Every page must contain visible text. 한글 본문 확인.\n\n` +
    '| Column | Value |\n| --- | --- |\n| Entry | Data |\n\n' +
    `\`\`\`text\ncode-${i} <literal>\nsecond line\nthird line\n\`\`\`\n\n`).join('') +
  '## Large document END\n\n<svg width="600" height="100"><rect width="600" height="100" fill="#e02020"/></svg>';

const browser = await chromium.launch({ channel: process.env.VERIFY_BROWSER ?? 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(({ markdown }) => {
    window.__testPdf = null;
    window.__pdfSaves = 0;
    window.__nativePdfSupported = false;
    window.__nativePdfCalls = 0;
    window.__nativePdfResult = '/fixtures/native.pdf';
    window.__captureSizes = [];
    window.__exportGeometry = [];
    window.__TAURI_INTERNALS__ = {
      invoke: async (command, args) => {
        if (command === 'get_pending_file') return '/fixtures/large.md';
        if (command === 'supports_native_pdf_export') return window.__nativePdfSupported;
        if (command === 'export_preview_pdf') {
          window.__nativePdfCalls++;
          window.__nativePdfArgs = args;
          return window.__nativePdfResult;
        }
        if (command === 'read_file') return args.path === '/fixtures/edit.md' ? window.__largeContent : markdown;
        if (command === 'open_file_dialog') return { path: '/fixtures/edit.md' };
        if (command === 'load_config') return { theme_style: 'Minimalism', theme_mode: 'dark' };
        if (command === 'save_file_dialog_pdf') {
          window.__pdfSaves++;
          window.__testPdf = args.pdfBytes;
          return '/fixtures/large.pdf';
        }
        if (command === 'save_config') return;
        throw new Error(`Unexpected native command: ${command}`);
      },
    };
    const original = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function (...args) {
      if (args[0] === 'image/jpeg') {
        window.__captureSizes.push([this.width, this.height]);
        const root = document.querySelector('iframe[aria-hidden="true"]')?.contentDocument?.querySelector('#markdown-preview');
        if (root) window.__exportGeometry.push({
          height: root.scrollHeight,
          rectHeight: root.getBoundingClientRect().height,
          lastY: root.lastElementChild?.getBoundingClientRect().bottom,
          blocks: root.querySelectorAll('pre code').length,
          contentVisibility: getComputedStyle(root.lastElementChild).contentVisibility,
        });
      }
      return original.apply(this, args);
    };
  }, { markdown });
  await page.route('https://levity.test/**', route => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: html });
    if (pathname === '/src/styles.css') return route.fulfill({ contentType: 'text/css', body: css });
    if (pathname === '/src/main.ts') return route.fulfill({ contentType: 'application/javascript', body: app.outputFiles[0].text });
    if (pathname === '/src/markdown_worker.ts') return route.fulfill({ contentType: 'application/javascript', body: worker.outputFiles[0].text });
    return route.abort();
  });
  await page.goto('https://levity.test/');
  await page.waitForFunction(() => document.querySelector('#markdown-preview .mermaid svg'), { timeout: 30000 });
  await page.waitForFunction(() => document.querySelector('#markdown-preview')?.textContent.includes('Large document END'));
  assert.equal(await page.locator('#markdown-preview pre code').count(), 90);
  assert.equal(await page.locator('#markdown-preview pre code').first().textContent(), 'code-0 <literal>\nsecond line\nthird line\n');
  console.log('PASS: app loaded the full Markdown document through its parser worker and rendered Mermaid.');

  const nativeInput = (await page.content())
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<link\b[^>]*>/gi, '')
    .replace('</head>', `<style>${css}</style></head>`);
  await writeFile(join(output, 'native-input.html'), nativeInput);

  // Export while the preview panel is hidden and its scroll position is not at the top.
  await page.locator('#preview-container').evaluate(element => { element.scrollTop = element.scrollHeight / 2; });
  await page.locator('#btn-layout-single').click();
  await page.locator('#btn-export').evaluate(button => button.click());
  await page.waitForFunction(() => window.__testPdf !== null, { timeout: 180000 });
  const bytes = new Uint8Array(await page.evaluate(() => window.__testPdf));
  const captures = await page.evaluate(() => window.__captureSizes);
  await writeFile(join(output, 'geometry.json'), JSON.stringify(await page.evaluate(() => window.__exportGeometry), null, 2));
  assert(captures.length > 15, `Expected a long PDF, got ${captures.length} captures`);
  assert(captures.every(([w, h]) => w <= 1440 && h <= 2136), 'An export canvas exceeded one page');
  assert.equal(await page.locator('iframe[aria-hidden="true"]').count(), 0, 'Export iframe leaked');
  assert.equal(await page.locator('#btn-export').isEnabled(), true, 'Export button was not restored');
  assert.equal(await page.evaluate(() => window.__pdfSaves), 1, 'PDF was saved more than once');
  await writeFile(join(output, 'large-markdown.pdf'), bytes);

  const pdf = await getDocument({ data: bytes }).promise;
  assert.equal(pdf.numPages, captures.length);
  let finalPageRedPixels = 0;
  for (let index = 1; index <= pdf.numPages; index++) {
    const pdfPage = await pdf.getPage(index);
    const viewport = pdfPage.getViewport({ scale: 0.6 });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    const context = canvas.getContext('2d');
    await pdfPage.render({ canvasContext: context, viewport, canvas }).promise;
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let darkPixels = 0;
    let redPixels = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (Math.min(data[i], data[i + 1], data[i + 2]) < 160) darkPixels++;
      if (data[i] > 160 && data[i + 1] < 100 && data[i + 2] < 100) redPixels++;
    }
    assert(darkPixels > 20, `PDF page ${index} is blank`);
    if (index === pdf.numPages) finalPageRedPixels = redPixels;
    if (index === 1 || index === pdf.numPages) {
      await writeFile(join(output, `page-${index}.png`), canvas.toBuffer('image/png'));
    }
  }
  assert(finalPageRedPixels > 100, 'The final document marker is missing from the last PDF page');
  assert.deepEqual(errors, [], 'Uncaught browser errors');
  await pdf.destroy();
  console.log(`PASS: all ${captures.length} PDF pages contain visible content, including the final marker.`);

  await page.evaluate(() => { window.__nativePdfSupported = true; });
  await page.locator('#btn-export').evaluate(button => button.click());
  await page.waitForFunction(() => window.__nativePdfCalls === 1 && !document.querySelector('#btn-export').disabled);
  assert.equal(await page.evaluate(() => window.__captureSizes.length), captures.length, 'Native export rasterized the document');
  assert.deepEqual(await page.evaluate(() => window.__nativePdfArgs), { defaultName: 'large.md' });
  await page.evaluate(() => { window.__nativePdfResult = null; });
  await page.locator('#btn-export').evaluate(button => button.click());
  await page.waitForFunction(() => window.__nativePdfCalls === 2 && !document.querySelector('#btn-export').disabled);
  assert.equal(await page.evaluate(() => window.__pdfSaves), 1, 'Cancelling native export invoked the raster fallback');
  console.log('PASS: native export bypasses canvas capture and handles save cancellation.');

  const largeContent = '# Megabyte document\n\n' + Array.from({ length: 1400 }, (_, i) =>
    `## Block ${i}\n\n${'Large Markdown content with ordinary text and inline **formatting**. '.repeat(16)}\n\n` +
    `\`\`\`text\ncode-${i} <literal>\n\`\`\`\n\n`).join('') + 'DOCUMENT_FINISHED';
  assert(Buffer.byteLength(largeContent) > 1_000_000);
  await page.evaluate(content => { window.__largeContent = content; }, largeContent);
  await page.locator('#btn-layout-split').click();
  await page.locator('#btn-open').click();
  await page.waitForFunction(() => document.querySelector('#markdown-preview')?.textContent.includes('DOCUMENT_FINISHED'), { timeout: 30000 });
  assert.equal(await page.locator('#markdown-preview pre code').count(), 1400);
  const retainedHeading = await page.locator('#markdown-preview h1').elementHandle();
  await page.locator('.cm-content').click();
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowDown' : 'Control+End');
  await page.keyboard.insertText('\nEDIT_FINISHED');
  await page.waitForFunction(() => document.querySelector('#markdown-preview')?.textContent.includes('EDIT_FINISHED'), { timeout: 30000 });
  assert.equal(await retainedHeading.evaluate(element => element.isConnected), true, 'An unchanged heading was rebuilt after editing');
  assert.deepEqual(errors, [], 'Uncaught browser errors during large-document editing');
  console.log('PASS: opened and edited a document over 1 MB, retaining unchanged preview nodes.');
  console.log(`Artifacts: ${output}`);
} finally {
  await browser.close();
}
