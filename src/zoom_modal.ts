export class ZoomModal {
  private zoomScale = 1.0;
  private panX = 0;
  private panY = 0;
  private isPanning = false;
  private panStartX = 0;
  private panStartY = 0;
  private isModalOpen = false;

  constructor(
    private modalEl: HTMLDivElement,
    private closeBtnEl: HTMLButtonElement,
    private zoomBodyEl: HTMLDivElement,
    private zoomContainerEl: HTMLDivElement
  ) {
    this.initEvents();
  }

  private initEvents(): void {
    this.closeBtnEl.addEventListener('click', () => this.close());

    this.modalEl.addEventListener('click', (e) => {
      if (e.target === this.modalEl) this.close();
    });

    this.zoomBodyEl.addEventListener('mousedown', (e) => {
      if (!this.isModalOpen) return;
      this.isPanning = true;
      this.zoomBodyEl.style.cursor = 'grabbing';
      this.panStartX = e.clientX - this.panX;
      this.panStartY = e.clientY - this.panY;
      e.preventDefault();
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.isPanning || !this.isModalOpen) return;
      this.panX = e.clientX - this.panStartX;
      this.panY = e.clientY - this.panStartY;
      this.updateZoomTransform();
    });

    window.addEventListener('mouseup', () => {
      if (this.isPanning) {
        this.isPanning = false;
        this.zoomBodyEl.style.cursor = 'grab';
      }
    });

    this.zoomBodyEl.addEventListener('wheel', (e) => {
      if (!this.isModalOpen) return;
      e.preventDefault();

      const rect = this.zoomBodyEl.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const imageX = (mouseX - this.panX) / this.zoomScale;
      const imageY = (mouseY - this.panY) / this.zoomScale;

      const zoomFactor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      const newScale = Math.min(10, Math.max(0.1, this.zoomScale * zoomFactor));

      this.panX = mouseX - imageX * newScale;
      this.panY = mouseY - imageY * newScale;
      this.zoomScale = newScale;

      this.updateZoomTransform();
    }, { passive: false });
  }

  private updateZoomTransform(): void {
    this.zoomContainerEl.style.transform = `translate(${this.panX}px, ${this.panY}px) scale(${this.zoomScale})`;
  }

  open(mermaidInnerHtml: string): void {
    this.zoomContainerEl.innerHTML = '';

    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = mermaidInnerHtml;

    const svgEl = tempDiv.querySelector('svg');
    if (!svgEl) return;

    svgEl.removeAttribute('width');
    svgEl.removeAttribute('height');
    svgEl.style.width = 'auto';
    svgEl.style.height = 'auto';

    this.zoomContainerEl.appendChild(svgEl);

    this.zoomScale = 1.0;
    this.panX = 0;
    this.panY = 0;
    this.isPanning = false;
    this.isModalOpen = true;

    this.updateZoomTransform();

    this.modalEl.style.display = 'flex';
    requestAnimationFrame(() => {
      this.modalEl.classList.add('active');
    });
  }

  close(): void {
    this.modalEl.classList.remove('active');
    this.isModalOpen = false;

    setTimeout(() => {
      if (!this.isModalOpen) {
        this.modalEl.style.display = 'none';
        this.zoomContainerEl.innerHTML = '';
      }
    }, 300);
  }

  isOpen(): boolean {
    return this.isModalOpen;
  }
}
