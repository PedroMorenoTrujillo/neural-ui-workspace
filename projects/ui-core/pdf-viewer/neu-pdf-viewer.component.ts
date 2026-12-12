import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  inject,
  input,
  output,
  signal,
  viewChild,
  effect,
  untracked,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import type { PDFDocumentProxy, PDFDocumentLoadingTask, PDFWorker, RenderTask } from 'pdfjs-dist';
import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
import { NeuButtonComponent } from '@neural-ui/core/button';
import { NeuInputComponent } from '@neural-ui/core/input';

@Component({
  selector: 'neu-pdf-viewer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NeuButtonComponent, NeuInputComponent],
  template: `
    <div class="controls">
      <neu-input
        [floatingLabel]="false"
        [label]="es ? 'Buscar en el documento' : 'Search document'"
        [(value)]="query"
        (keydown.enter)="find()"
      />
      <button type="button" neu-button [disabled]="!count() || !query().trim()" (click)="find()">
        {{ es ? 'Buscar siguiente' : 'Find next' }}
      </button>
    </div>
    <div class="toolbar">
      <div class="group">
        <button
          type="button"
          neu-button
          variant="outline"
          [disabled]="page() <= 1"
          (click)="go(page() - 1)"
        >
          {{ es ? 'Anterior' : 'Previous' }}
        </button>
        <span role="status">{{ page() }} / {{ count() }}</span>
        <button
          type="button"
          neu-button
          variant="outline"
          [disabled]="page() >= count()"
          (click)="go(page() + 1)"
        >
          {{ es ? 'Siguiente' : 'Next' }}
        </button>
      </div>
      <div class="group">
        <button
          type="button"
          neu-button
          variant="ghost"
          [ariaLabel]="es ? 'Reducir' : 'Zoom out'"
          [disabled]="zoom() <= 50 || !count()"
          (click)="scale(-25)"
        >
          −
        </button>
        <span>{{ zoom() }}%</span>
        <button
          type="button"
          neu-button
          variant="ghost"
          [ariaLabel]="es ? 'Ampliar' : 'Zoom in'"
          [disabled]="zoom() >= 250 || !count()"
          (click)="scale(25)"
        >
          +
        </button>
      </div>
      <div class="group files">
        <button
          type="button"
          neu-button
          variant="outline"
          [disabled]="!count()"
          (click)="download()"
        >
          {{ es ? 'Descargar' : 'Download' }}
        </button>
        <button type="button" neu-button variant="outline" [disabled]="!count()" (click)="print()">
          {{ es ? 'Imprimir' : 'Print' }}
        </button>
      </div>
    </div>
    @if (message()) {
      <span role="status">{{ message() }}</span>
    }
    @if (error()) {
      <span role="alert">{{ error() }}</span>
    }
    <div
      class="sheet"
      tabindex="0"
      role="region"
      [attr.aria-label]="filename()"
      [hidden]="!count()"
    >
      <canvas #pageCanvas [style.inline-size.%]="zoom()">{{ pageText() }}</canvas>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--neu-space-4);
      container-type: inline-size;
    }
    .toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: var(--neu-space-3);
    }
    .group {
      display: grid;
      align-items: center;
      grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
      gap: var(--neu-space-2);
      text-align: center;
      font-variant-numeric: tabular-nums;
    }
    .files {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    @container (max-width: 39rem) {
      .toolbar {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
      }
      button {
        inline-size: 100%;
        padding-inline: var(--neu-space-1);
        white-space: normal;
        overflow-wrap: anywhere;
      }
    }
    .controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--neu-space-3);
    }
    .controls:first-child {
      align-items: end;
    }
    neu-input {
      flex: 1 1 12rem;
      min-inline-size: 0;
    }
    .sheet {
      overflow: auto;
      max-block-size: 70vh;
      background: var(--neu-surface-3);
      border: 1px solid var(--neu-border);
      border-radius: var(--neu-radius-md);
    }
    canvas {
      display: block;
      margin-inline: auto;
      max-inline-size: none;
    }
  `,
})
export class NeuPdfViewerComponent {
  protected readonly es = inject(NEURAL_LOCALE).toLowerCase().startsWith('es');
  readonly source = input.required<Blob | Uint8Array>();
  readonly workerSrc = input.required<string>();
  readonly filename = input('document.pdf');
  readonly pageChange = output<number>();
  readonly loadError = output<string>();
  protected readonly count = signal(0);
  protected readonly page = signal(0);
  protected readonly zoom = signal(100);
  protected readonly query = signal('');
  protected readonly message = signal('');
  protected readonly error = signal('');
  protected readonly pageText = signal('');
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('pageCanvas');
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private doc?: PDFDocumentProxy;
  private task?: PDFDocumentLoadingTask;
  private worker?: PDFWorker;
  private port?: Worker;
  private render?: RenderTask;
  private objectUrl?: string;
  private printFrame?: HTMLIFrameElement;
  private generation = 0;
  private drawing = 0;
  private search = 0;
  constructor() {
    effect(() => {
      const source = this.source(),
        worker = this.workerSrc();
      if (this.browser) untracked(() => void this.load(source, worker));
    });
    inject(DestroyRef).onDestroy(() => this.release());
  }
  private release(): void {
    this.generation++;
    this.drawing++;
    this.search++;
    this.render?.cancel();
    this.render = undefined;
    this.printFrame?.remove();
    this.printFrame = undefined;
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = undefined;
    this.doc = undefined;
    const { task, worker, port } = this;
    this.task = undefined;
    this.worker = undefined;
    this.port = undefined;
    const close = () => {
      worker?.destroy();
      port?.terminate();
    };
    if (task) void task.destroy().then(close, close);
    else close();
  }
  private fail(): void {
    this.message.set('');
    this.error.set(this.es ? 'No se pudo mostrar el PDF.' : 'Could not display the PDF.');
    this.loadError.emit(this.error());
  }
  private async load(source: Blob | Uint8Array, src: string): Promise<void> {
    this.release();
    const id = this.generation;
    this.page.set(0);
    this.count.set(0);
    this.zoom.set(100);
    this.query.set('');
    this.pageText.set('');
    this.error.set('');
    this.message.set(this.es ? 'Cargando…' : 'Loading…');
    try {
      const url = new URL(src, document.baseURI);
      if (!src || url.origin !== location.origin || !['https:', 'http:'].includes(url.protocol))
        throw Error();
      const pdf = await import('pdfjs-dist');
      const data =
        source instanceof Blob
          ? new Uint8Array(await source.arrayBuffer())
          : new Uint8Array(source);
      if (id !== this.generation) return;
      this.objectUrl = URL.createObjectURL(new Blob([data.slice()], { type: 'application/pdf' }));
      this.port = new Worker(url, { type: 'module' });
      this.worker = pdf.PDFWorker.create({ port: this.port });
      this.port.onerror = () => {
        if (id === this.generation) {
          this.release();
          this.count.set(0);
          this.fail();
        }
      };
      this.task = pdf.getDocument({
        data,
        worker: this.worker,
        enableXfa: false,
        useWorkerFetch: false,
      });
      const doc = await this.task.promise;
      if (id !== this.generation) return;
      this.doc = doc;
      this.count.set(doc.numPages);
      this.message.set('');
      this.go(1);
    } catch {
      if (id === this.generation) {
        this.release();
        this.fail();
      }
    }
  }
  protected go(page: number): void {
    if (page < 1 || page > this.count()) return;
    this.search++;
    this.message.set('');
    this.page.set(page);
    this.pageChange.emit(page);
    this.canvas().nativeElement.parentElement?.scrollTo(0, 0);
    void this.paint();
  }
  protected scale(step: number): void {
    this.zoom.update((z) => Math.max(50, Math.min(250, z + step)));
    void this.paint();
  }
  private async text(doc: PDFDocumentProxy, index: number): Promise<string> {
    const page = await doc.getPage(index);
    return (await page.getTextContent()).items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ');
  }
  private async paint(): Promise<void> {
    const doc = this.doc;
    if (!doc) return;
    const id = ++this.drawing;
    this.render?.cancel();
    const canvas = this.canvas().nativeElement;
    this.error.set('');
    this.pageText.set('');
    canvas.width = 0;
    try {
      const index = this.page();
      const p = await doc.getPage(index);
      if (id !== this.drawing) return;
      const base = p.getViewport({ scale: 1 });
      const width = canvas.parentElement?.clientWidth || 800;
      const viewport = p.getViewport({
        scale: Math.min(
          (((width * this.zoom()) / 100) * Math.min(window.devicePixelRatio || 1, 2)) / base.width,
          4096 / Math.max(base.width, base.height),
        ),
      });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      this.render = p.render({ canvas, viewport });
      await this.render.promise;
      if (id !== this.drawing) return;
      const text = await this.text(doc, index);
      if (id === this.drawing) this.pageText.set(text);
    } catch {
      if (id === this.drawing) this.fail();
    }
  }
  protected async find(): Promise<void> {
    const doc = this.doc,
      query = this.query().trim().toLowerCase();
    if (!doc || !query) return;
    const id = ++this.search;
    this.message.set(this.es ? 'Buscando…' : 'Searching…');
    try {
      for (let step = 0; step < doc.numPages; step++) {
        const index = ((this.page() + step) % doc.numPages) + 1;
        const text = await this.text(doc, index);
        if (id !== this.search) return;
        if (text.toLowerCase().includes(query)) {
          this.go(index);
          this.message.set((this.es ? 'Coincidencia en página ' : 'Match on page ') + index);
          return;
        }
      }
      this.message.set(this.es ? 'Sin resultados' : 'No results');
    } catch {
      if (id === this.search) this.fail();
    }
  }
  protected download(): void {
    if (!this.objectUrl) return;
    const link = document.createElement('a');
    link.href = this.objectUrl;
    link.download = this.filename();
    link.click();
  }
  protected print(): void {
    if (!this.objectUrl) return;
    this.printFrame?.remove();
    const frame = document.createElement('iframe');
    this.printFrame = frame;
    frame.hidden = true;
    frame.src = this.objectUrl;
    frame.onload = () => frame.contentWindow?.print();
    document.body.append(frame);
  }
}
