import { TestBed } from '@angular/core/testing';
import { NeuQrCodeComponent } from './neu-qr-code.component';

describe('QR code', () => {
  it('updates and exports geometry only, with a quiet zone', () => {
    const f = TestBed.createComponent(NeuQrCodeComponent);
    f.componentRef.setInput('value', 'A');
    f.detectChanges();
    const svg = f.componentInstance.toSvg();
    expect(svg).toContain('viewBox="0 0 29 29"');
    expect(f.nativeElement.querySelector('path').getAttribute('d')).toContain('M4 4');
    f.componentRef.setInput('value', '<script>á');
    expect(f.componentInstance.toSvg()).not.toContain('script');
    expect(f.componentInstance.toSvg()).not.toBe(svg);
    for (const text of ['', 'a'.repeat(5000), 'a'.repeat(9000)]) {
      f.componentRef.setInput('value', text);
      f.detectChanges();
      expect(f.componentInstance.toSvg()).toBeNull();
      expect(!!f.nativeElement.querySelector('[role=alert]')).toBe(!!text);
    }
  });
});
