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
  afterNextRender,
  Injector,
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
    <header>
      <span class="filename" [title]="filename()">{{ filename() }}</span>
      <button
        neu-button
        type="button"
        class="tool"
        tone="neutral"
        size="sm"
        variant="ghost"
        [ariaLabel]="es ? 'Buscar en el documento' : 'Search document'"
        [title]="es ? 'Buscar en el documento' : 'Search document'"
        #toggle
        [attr.aria-expanded]="searchOpen()"
        (click)="toggleSearch()"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6" />
        </svg>
      </button>
      <button
        neu-button
        type="button"
        class="tool"
        tone="neutral"
        size="sm"
        variant="ghost"
        [ariaLabel]="es ? 'Descargar' : 'Download'"
        [title]="es ? 'Descargar' : 'Download'"
        [disabled]="!count()"
        (click)="download()"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
        </svg>
      </button>
      <button
        neu-button
        type="button"
        class="tool"
        tone="neutral"
        size="sm"
        variant="ghost"
        [ariaLabel]="es ? 'Imprimir' : 'Print'"
        [title]="es ? 'Imprimir' : 'Print'"
        [disabled]="!count()"
        (click)="print()"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1" />
        </svg>
      </button>
    </header>
    @if (searchOpen()) {
      <div class="search" (keydown.escape)="toggleSearch()">
        <neu-input
          #field
          [floatingLabel]="false"
          size="sm"
          [label]="es ? 'Buscar en el documento' : 'Search document'"
          [(value)]="query"
          (keydown.enter)="find()"
        />
        <button
          neu-button
          type="button"
          size="sm"
          [ariaLabel]="es ? 'Buscar siguiente' : 'Find next'"
          [disabled]="!count() || !query().trim()"
          (click)="find()"
        >
          {{ es ? 'Buscar' : 'Find' }}
        </button>
      </div>
    }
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
    <footer>
      <div class="group">
        <button
          neu-button
          type="button"
          class="tool"
          tone="neutral"
          size="sm"
          variant="ghost"
          [ariaLabel]="es ? 'Anterior' : 'Previous'"
          [title]="es ? 'Anterior' : 'Previous'"
          [disabled]="page() <= 1"
          (click)="go(page() - 1)"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="m15 6-6 6 6 6" />
          </svg>
        </button>
        <span role="status">{{ page() }} / {{ count() }}</span>
        <button
          neu-button
          type="button"
          class="tool"
          tone="neutral"
          size="sm"
          variant="ghost"
          [ariaLabel]="es ? 'Siguiente' : 'Next'"
          [title]="es ? 'Siguiente' : 'Next'"
          [disabled]="page() >= count()"
          (click)="go(page() + 1)"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="m9 6 6 6-6 6" />
          </svg>
        </button>
      </div>
      <div class="group">
        <button
          neu-button
          type="button"
          class="tool"
          tone="neutral"
          size="sm"
          variant="ghost"
          [ariaLabel]="es ? 'Reducir' : 'Zoom out'"
          [title]="es ? 'Reducir' : 'Zoom out'"
          [disabled]="zoom() <= 50 || !count()"
          (click)="scale(-25)"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M5 12h14" />
          </svg>
        </button>
        <span>{{ zoom() }}%</span>
        <button
          neu-button
          type="button"
          class="tool"
          tone="neutral"
          size="sm"
          variant="ghost"
          [ariaLabel]="es ? 'Ampliar' : 'Zoom in'"
          [title]="es ? 'Ampliar' : 'Zoom in'"
          [disabled]="zoom() >= 250 || !count()"
          (click)="scale(25)"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M5 12h14M12 5v14" />
          </svg>
        </button>
      </div>
    </footer>
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      border: 1px solid var(--neu-border);
      border-radius: var(--neu-radius-md);
      container-type: inline-size;
    }
    header,
    footer,
    .group,
    .search {
      display: flex;
      align-items: center;
    }
    header,
    footer {
      padding: 0.375rem 0.625rem;
      gap: 0.5rem;
    }
    .filename {
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-inline-end: auto;
      padding-inline-start: 0.5rem;
      font-size: 0.875rem;
    }
    footer {
      justify-content: space-between;
      flex-wrap: wrap;
    }
    .group {
      gap: 0.25rem;
      font-size: 0.875rem;
      font-variant-numeric: tabular-nums;
    }
    .group span {
      min-inline-size: 3.25em;
      text-align: center;
      white-space: nowrap;
    }
    .tool {
      inline-size: 2.375rem;
      min-block-size: 2.375rem;
      padding: 0;
      flex-shrink: 0;
    }
    .search {
      padding: 0.625rem 1rem 1rem;
      gap: 0.625rem;
      align-items: end;
    }
    neu-input {
      flex: 1;
      min-inline-size: 0;
    }
    :host > span {
      padding: 0.5rem 1rem;
      font-size: 0.875rem;
    }
    .sheet {
      overflow: auto;
      max-block-size: 65vh;
      background: color-mix(in srgb, currentColor 6%, transparent);
      border-block: 1px solid var(--neu-border);
      padding: clamp(0.5rem, 3cqi, 1.5rem);
    }
    canvas {
      display: block;
      margin-inline: auto;
      max-inline-size: none;
      box-shadow: 0 1px 5px #0f172a24;
    }
    :host-context([dir='rtl']) footer .group:first-child svg {
      transform: scaleX(-1);
    }
    @container (max-width:19rem) {
      header,
      footer {
        padding-inline: 0.25rem;
      }
      footer {
        gap: 0.25rem;
      }
      .group {
        gap: 0;
        font-size: 0.8125rem;
      }
      .tool {
        inline-size: 2.125rem;
      }
      .filename {
        padding-inline-start: 0.25rem;
      }
      .search {
        padding-inline: 0.5rem;
      }
    }
    @container (max-width:15rem) {
      footer {
        justify-content: center;
      }
    }
  `,
})
export class NeuPdfViewerComponent {
  private readonly injector = inject(Injector);
  protected readonly searchOpen = signal(false);
  private readonly field = viewChild<NeuInputComponent>('field');
  private readonly toggle = viewChild<ElementRef<HTMLButtonElement>>('toggle');
  protected toggleSearch(): void {
    this.searchOpen.update((open) => !open);
    if (!this.searchOpen()) {
      this.search++;
      if (this.doc) this.message.set('');
      this.toggle()?.nativeElement.focus();
      return;
    }
    afterNextRender(() => this.field()?.focus(), { injector: this.injector });
  }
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
          (((width * this.zoom()) / 100) *
            Math.min(Math.max(window.devicePixelRatio || 1, 1.5), 2)) /
            base.width,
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
