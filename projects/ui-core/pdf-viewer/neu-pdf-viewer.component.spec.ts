import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { NeuPdfViewerComponent } from './neu-pdf-viewer.component';
it('rejects external worker URLs before loading any document bytes', async () => {
  const f = TestBed.createComponent(NeuPdfViewerComponent);
  f.componentRef.setInput('source', new Uint8Array([0]));
  f.componentRef.setInput('workerSrc', 'https://invalid.example/worker.mjs');
  let error = '';
  f.componentInstance.loadError.subscribe((message) => (error = message));
  f.detectChanges();
  await f.whenStable();
  expect(error).toBeTruthy();
  expect(f.componentInstance['count']()).toBe(0);
  f.componentInstance['go'](1);
  expect(f.componentInstance['page']()).toBe(0);
});

const pdf = vi.hoisted(() => ({
  open: vi.fn(),
  destroy: vi.fn(),
  terminate: vi.fn(),
}));
vi.mock('pdfjs-dist', () => ({
  getDocument: pdf.open,
  PDFWorker: { create: () => ({ destroy: pdf.destroy }) },
}));

for (const locale of ['es', 'en']) {
  it('renders, searches across pages and releases a local PDF in ' + locale, async () => {
    TestBed.overrideProvider(NEURAL_LOCALE, { useValue: locale });
    const es = locale === 'es';
    const f = TestBed.createComponent(NeuPdfViewerComponent);
    const c = f.componentInstance;
    const cancel = vi.fn();
    const getPage = vi.fn(async (index: number) => ({
      getViewport: ({ scale }: { scale: number }) => ({ width: 200 * scale, height: 400 * scale }),
      render: () => ({ cancel, promise: Promise.resolve() }),
      getTextContent: async () => ({
        items: [{ str: index === 2 ? 'Second' : 'First' }, { type: 'endMarkedContent' }],
      }),
    }));
    const destroy = vi.fn(async () => {});
    pdf.open.mockReturnValue({ promise: Promise.resolve({ numPages: 2, getPage }), destroy });
    const previous = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollTo');
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      value: vi.fn(),
    });
    const revoke = vi.fn();
    const anchor = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const originalURL = URL;
    vi.stubGlobal(
      'URL',
      class extends originalURL {
        static override createObjectURL = () => 'blob:test';
        static override revokeObjectURL = revoke;
      },
    );
    vi.stubGlobal(
      'Worker',
      class {
        terminate = pdf.terminate;
      },
    );
    try {
      f.componentRef.setInput('source', new Uint8Array([1, 2]));
      f.componentRef.setInput('workerSrc', '/worker.mjs');
      f.detectChanges();
      await vi.waitFor(() => expect(c['pageText']()).toContain('First'));
      f.detectChanges();
      expect(c['count']()).toBe(2);
      c['toggleSearch']();
      f.detectChanges();
      await c['find']();
      expect(c['message']()).toBe('');
      c['query'].set(' SECOND ');
      await c['find']();
      expect(c['page']()).toBe(2);
      expect(c['message']()).toContain(es ? 'página 2' : 'page 2');
      c['query'].set('missing');
      await c['find']();
      expect(c['message']()).toBe(es ? 'Sin resultados' : 'No results');
      const pending = c['find']();
      c['toggleSearch']();
      await pending;
      expect(document.activeElement).toBe(f.nativeElement.querySelector('button'));
      expect(c['message']()).toBe('');
      c['scale'](500);
      expect(c['zoom']()).toBe(250);
      c['scale'](-500);
      expect(c['zoom']()).toBe(50);
      await c['paint']();
      expect(cancel).toHaveBeenCalled();
      c['download']();
      expect(anchor).toHaveBeenCalledOnce();
      getPage.mockRejectedValueOnce(new Error('page'));
      await c['find']();
      expect(c['error']()).toContain(es ? 'No se pudo' : 'Could not');
      getPage.mockRejectedValueOnce(new Error('paint'));
      await c['paint']();
      expect(c['error']()).toBeTruthy();
      f.destroy();
      await Promise.resolve();
      expect(destroy).toHaveBeenCalledOnce();
      expect(pdf.terminate).toHaveBeenCalled();
      expect(revoke).toHaveBeenCalledWith('blob:test');
    } finally {
      anchor.mockRestore();
      vi.unstubAllGlobals();
      if (previous) Object.defineProperty(HTMLElement.prototype, 'scrollTo', previous);
      else Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo');
    }
  });
}
it('guards actions while no document is available', async () => {
  const f = TestBed.createComponent(NeuPdfViewerComponent);
  f.componentRef.setInput('source', new Blob());
  f.componentRef.setInput('workerSrc', '');
  f.detectChanges();
  const c = f.componentInstance;
  c['download']();
  c['print']();
  c['toggleSearch']();
  f.detectChanges();
  c['toggleSearch']();
  await c['paint']();
  await c['find']();
  expect(c['error']()).toBeTruthy();
  expect(document.querySelector('iframe[hidden]')).toBeNull();
});
