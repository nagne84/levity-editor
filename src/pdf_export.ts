import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

const margin = 15;
const printWidth = 180;
const printHeight = 267;
const captureWidth = 720;
const pagePixels = Math.floor(captureWidth * printHeight / printWidth);

export async function createMarkdownPdf(
  preview: HTMLElement,
  onProgress: (page: number, total: number) => void = () => {},
): Promise<Uint8Array> {
  const snapshot = preview.cloneNode(true);
  if (!(snapshot instanceof HTMLElement)) throw new Error('미리보기를 복사할 수 없습니다.');

  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${captureWidth}px;height:${pagePixels}px;border:0;pointer-events:none;`;
  document.body.appendChild(frame);

  try {
    const exportDocument = frame.contentDocument;
    if (!exportDocument) throw new Error('PDF 렌더링 문서를 만들 수 없습니다.');

    const stylesReady: Promise<void>[] = [];
    for (const style of document.querySelectorAll('style, link[rel="stylesheet"]')) {
      if (!(style instanceof HTMLStyleElement || style instanceof HTMLLinkElement) || !style.sheet) continue;
      try {
        const inline = exportDocument.createElement('style');
        inline.textContent = Array.from(style.sheet.cssRules, rule => rule.cssText).join('\n');
        exportDocument.head.appendChild(inline);
        continue;
      } catch {
        // Cross-origin font stylesheets cannot be read through CSSOM.
      }
      const copy = style.cloneNode(true);
      if (copy instanceof HTMLLinkElement) {
        stylesReady.push(new Promise(resolve => {
          copy.onload = () => resolve();
          copy.onerror = () => resolve();
        }));
      }
      exportDocument.head.appendChild(copy);
    }
    const exportStyle = exportDocument.createElement('style');
    exportStyle.textContent = `
      :root { --text-color:#111827; --preview-text:#111827; --preview-bg:#fff;
        --border-color:#d1d5db; --editor-bg:#fff; --editor-text:#111827; }
      html, body { margin:0 !important; padding:0 !important; width:${captureWidth}px !important;
        height:auto !important; overflow:visible !important; background:#fff !important; color:#111827 !important; }
      #markdown-preview { display:block !important; width:${captureWidth}px !important;
        height:auto !important; min-height:0 !important; overflow:visible !important;
        background:#fff !important; color:#111827 !important; }
      #markdown-preview * { content-visibility:visible !important; contain-intrinsic-size:none !important; }
      #markdown-preview pre { white-space:pre-wrap !important; overflow-wrap:anywhere; overflow:visible !important; }
      #markdown-preview .table-container { overflow:visible !important; }
      #markdown-preview table { width:100%; table-layout:fixed; overflow-wrap:anywhere; }
      #markdown-preview svg, #markdown-preview img { max-width:100%; }
      #markdown-preview mark { background:transparent; color:inherit; }
    `;
    exportDocument.head.appendChild(exportStyle);
    exportDocument.body.appendChild(snapshot);
    await Promise.all(stylesReady);
    await exportDocument.fonts.ready;
    await Promise.all(Array.from(snapshot.querySelectorAll('img'), image => image.decode().catch(() => {})));

    let total = 1;
    const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4', compress: true });

    for (let page = 0; page < total; page++) {
      await new Promise<void>(resolve => setTimeout(resolve, 0));
      // Each backing canvas stays page-sized, regardless of document length.
      const canvas = await html2canvas(snapshot, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        width: captureWidth,
        height: pagePixels,
        y: page * pagePixels,
        windowWidth: captureWidth,
        windowHeight: pagePixels,
        scrollX: 0,
        scrollY: 0,
        onclone: (_document, clone) => {
          // html2canvas lays out its own clone; paginate that layout, not the source viewport.
          if (page === 0) {
            const height = Math.max(clone.scrollHeight, clone.getBoundingClientRect().height);
            total = Math.max(1, Math.ceil(height / pagePixels));
          }
        },
      });
      try {
        onProgress(page + 1, total);
        const image = canvas.toDataURL('image/jpeg', 0.95);
        if (!image.startsWith('data:image/jpeg')) throw new Error('PDF 페이지 이미지 생성에 실패했습니다.');
        if (page > 0) pdf.addPage();
        pdf.addImage(image, 'JPEG', margin, margin, printWidth, printHeight);
      } finally {
        canvas.width = 0;
        canvas.height = 0;
      }
    }

    return new Uint8Array(pdf.output('arraybuffer'));
  } finally {
    frame.remove();
  }
}
