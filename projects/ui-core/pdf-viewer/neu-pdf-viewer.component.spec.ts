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
