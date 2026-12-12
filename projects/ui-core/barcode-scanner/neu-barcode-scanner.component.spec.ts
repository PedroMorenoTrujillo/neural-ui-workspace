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
