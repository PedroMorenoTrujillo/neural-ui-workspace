import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
import { TestBed } from '@angular/core/testing';
import { NeuBarcodeScannerComponent } from './neu-barcode-scanner.component';
import { vi } from 'vitest';
it('never starts capture implicitly and closes streams that arrive after stop', async () => {
  const stop = vi.fn();
  const getUserMedia = vi.fn(async () => ({ getTracks: () => [{ stop }] }));
  const previous = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices');
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
  try {
    const f = TestBed.createComponent(NeuBarcodeScannerComponent);
    f.detectChanges();
    expect(getUserMedia).not.toHaveBeenCalled();
    const c = f.componentInstance;
    const pending = c.start();
    c.stop();
    await pending;
    expect(stop).toHaveBeenCalledOnce();
    getUserMedia.mockRejectedValueOnce(new Error());
    await c.start();
    expect(c['error']()).toBeTruthy();
    expect(c['active']()).toBe(false);
  } finally {
    if (previous) Object.defineProperty(navigator, 'mediaDevices', previous);
    else Reflect.deleteProperty(navigator, 'mediaDevices');
  }
});

const decode = vi.hoisted(() => vi.fn());
vi.mock('@zxing/library', () => ({
  BinaryBitmap: class {},
  HybridBinarizer: class {},
  RGBLuminanceSource: class {},
  MultiFormatReader: class {
    decode = decode;
  },
  BarcodeFormat: ['QR_CODE'],
}));
for (const locale of ['es', 'en']) {
  it('handles missing, invalid, unreadable and valid files in ' + locale, async () => {
    TestBed.overrideProvider(NEURAL_LOCALE, { useValue: locale });
    const es = locale === 'es';
    const f = TestBed.createComponent(NeuBarcodeScannerComponent);
    f.detectChanges();
    const c = f.componentInstance;
    const close = vi.fn();
    const file = new File(['qr'], 'test.png', { type: 'image/png' });
    const create = vi.fn(async () => ({ width: 2, height: 1, close }));
    vi.stubGlobal('createImageBitmap', create);
    const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      fillRect: vi.fn(),
      drawImage: vi.fn(),
      getImageData: () => ({ data: new Uint8ClampedArray(8) }),
    } as unknown as CanvasRenderingContext2D);
    try {
      await c['scanFile']();
      expect(create).not.toHaveBeenCalled();
      create.mockRejectedValueOnce(new Error());
      await c['scanFile'](file);
      f.detectChanges();
      expect(c['error']()).toContain(es ? 'leer la imagen' : 'read the image');
      context.mockReturnValueOnce(null);
      await c['scanFile'](file);
      expect(c['error']()).toContain(es ? 'legible' : 'readable');
      decode.mockReturnValueOnce({ getText: () => 'ABC', getBarcodeFormat: () => 0 });
      const scanned = vi.fn();
      c.scanned.subscribe(scanned);
      await c['scanFile'](file);
      f.detectChanges();
      expect(scanned).toHaveBeenCalledWith({ text: 'ABC', format: 'QR_CODE' });
      expect(f.nativeElement.textContent).toContain('ABC');
      const pending = c['scanFile'](file);
      c.stop();
      await pending;
      expect(scanned).toHaveBeenCalledOnce();
      expect(close).toHaveBeenCalledTimes(3);
    } finally {
      context.mockRestore();
      vi.unstubAllGlobals();
    }
  });
  it(
    'offers a camera-only mode and releases the active stream on failure in ' + locale,
    async () => {
      TestBed.overrideProvider(NEURAL_LOCALE, { useValue: locale });
      const f = TestBed.createComponent(NeuBarcodeScannerComponent);
      f.componentRef.setInput('allowImage', false);
      f.detectChanges();
      const c = f.componentInstance;
      const stop = vi.fn();
      const getUserMedia = vi.fn(async () => ({ active: true, getTracks: () => [{ stop }] }));
      const previous = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices');
      Object.defineProperty(navigator, 'mediaDevices', {
        value: { getUserMedia },
        configurable: true,
      });
      const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
      const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
      try {
        const pending = c.start();
        f.detectChanges();
        expect(f.nativeElement.textContent).toContain(
          locale === 'es' ? 'Detener cámara' : 'Stop camera',
        );
        await pending;
        expect(stop).toHaveBeenCalledOnce();
        expect(c['active']()).toBe(false);
        getUserMedia.mockRejectedValueOnce(new Error());
        await c.start();
        expect(c['error']()).toContain(locale === 'es' ? 'permisos' : 'permissions');
      } finally {
        play.mockRestore();
        context.mockRestore();
        if (previous) Object.defineProperty(navigator, 'mediaDevices', previous);
        else Reflect.deleteProperty(navigator, 'mediaDevices');
      }
    },
  );
}
