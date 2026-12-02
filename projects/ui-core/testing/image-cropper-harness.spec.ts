import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { NeuImageCropperComponent } from '@neural-ui/core/image-cropper';
import { NeuImageCropperHarness } from './public_api';

describe('NeuImageCropperHarness', () => {
  it('waits for the image, moves its controls, applies the crop, and cancels', async () => {
    const originalCreate = Object.getOwnPropertyDescriptor(window.URL, 'createObjectURL');
    const originalRevoke = Object.getOwnPropertyDescriptor(window.URL, 'revokeObjectURL');
    Object.defineProperties(window.URL, {
      createObjectURL: { configurable: true, value: () => 'blob:https://example.test/harness' },
      revokeObjectURL: { configurable: true, value: vi.fn() },
    });
    const drawImage = vi.fn();
    const blob = new Blob(['crop'], { type: 'image/png' });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      { drawImage } as unknown as CanvasRenderingContext2D,
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => callback(blob));
    try {
      const fixture = TestBed.createComponent(NeuImageCropperComponent);
      fixture.componentRef.setInput('file', new File(['pixels'], 'sample.png', { type: 'image/png' }));
      const crops = vi.fn();
      const cancellations = vi.fn();
      fixture.componentInstance.cropped.subscribe(crops);
      fixture.componentInstance.cancelRequested.subscribe(cancellations);
      const harness = await TestbedHarnessEnvironment.harnessForFixture(fixture, NeuImageCropperHarness);
      expect(await harness.isReady()).toBe(false);
      expect(await harness.isApplyEnabled()).toBe(false);
      expect(await harness.getError()).toBeNull();

      const host: HTMLElement = fixture.nativeElement;
      const image = host.querySelector('img')!;
      Object.defineProperties(image, {
        currentSrc: { configurable: true, value: image.src },
        naturalWidth: { configurable: true, value: 600 },
        naturalHeight: { configurable: true, value: 400 },
      });
      image.dispatchEvent(new Event('load'));

      expect(await harness.isReady()).toBe(true);
      expect(await harness.isApplyEnabled()).toBe(true);
      expect(await harness.getZoom()).toBe(100);
      await harness.setZoom(150);
      await harness.setPosition('horizontal', 75);
      await harness.setPosition('vertical', 25);
      expect(await harness.getZoom()).toBe(150);
      expect(await harness.getPosition('horizontal')).toBe(75);
      expect(await harness.getPosition('vertical')).toBe(25);
      await harness.apply();
      expect(drawImage).toHaveBeenCalledOnce();
      expect(crops).toHaveBeenCalledExactlyOnceWith(blob);

      await harness.cancel();
      expect(cancellations).toHaveBeenCalledOnce();
      fixture.componentRef.setInput('file', new File(['text'], 'sample.txt', { type: 'text/plain' }));
      expect(await harness.getError()).toBeTruthy();
      expect(await harness.isApplyEnabled()).toBe(false);
    } finally {
      TestBed.resetTestingModule();
      vi.restoreAllMocks();
      if (originalCreate) Object.defineProperty(window.URL, 'createObjectURL', originalCreate);
      else Reflect.deleteProperty(window.URL, 'createObjectURL');
      if (originalRevoke) Object.defineProperty(window.URL, 'revokeObjectURL', originalRevoke);
      else Reflect.deleteProperty(window.URL, 'revokeObjectURL');
    }
  });
});
