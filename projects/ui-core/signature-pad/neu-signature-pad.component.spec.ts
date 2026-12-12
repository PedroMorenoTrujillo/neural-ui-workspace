import { TestBed } from '@angular/core/testing';
import { NeuSignaturePadComponent } from './neu-signature-pad.component';

describe('Signature pad', () => {
  it('focuses the surface and discards only unfinished strokes on form reset', () => {
    const f = TestBed.createComponent(NeuSignaturePadComponent);
    const pad = f.componentInstance;
    const initial = [[{ x: 0.1, y: 0.4 }]];
    pad.value.set(initial);
    f.detectChanges();
    const svg = f.nativeElement.querySelector('svg');
    svg.setPointerCapture = () => {};
    svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 50 });
    pad.focus({ preventScroll: true });
    expect(document.activeElement).toBe(svg);
    const send = (type: string) =>
      svg.dispatchEvent(
        Object.assign(new Event(type), { pointerId: 2, clientX: 24, clientY: 28, button: 0 }),
      );
    send('pointerdown');
    pad.reset();
    send('pointerup');
    expect(pad.value()).toBe(initial);
    svg.blur();
    f.componentRef.setInput('disabled', true);
    pad.focus();
    expect(document.activeElement).not.toBe(svg);
  });

  it('commits only completed strokes and ignores other pointers and disabled operations', () => {
    const f = TestBed.createComponent(NeuSignaturePadComponent);
    f.detectChanges();
    const pad = f.componentInstance;
    const svg = f.nativeElement.querySelector('svg');
    svg.setPointerCapture = () => {};
    svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 50 });
    const send = (type: string, pointerId = 1, clientX = 25) =>
      svg.dispatchEvent(
        Object.assign(new Event(type), { pointerId, clientX, clientY: 25, button: 0 }),
      );
    send('pointerdown');
    send('pointermove', 2);
    send('pointercancel');
    send('pointerup');
    expect(pad.value()).toEqual([]);
    send('pointerdown');
    send('pointerdown', 2);
    send('pointerup', 2);
    send('pointermove', 1, 200);
    send('pointerup', 1, 200);
    expect(pad.value()).toEqual([
      [
        { x: 0.25, y: 0.5 },
        { x: 1, y: 0.5 },
      ],
    ]);
    f.detectChanges();
    expect(svg.querySelector('g path').getAttribute('d')).toContain('M150 100L600 100');
    send('pointerdown');
    send('pointerup');
    pad.undo();
    expect(pad.value().length).toBe(1);
    f.componentRef.setInput('disabled', true);
    pad.undo();
    pad.clear();
    send('pointerdown');
    send('pointerup');
    expect(pad.value().length).toBe(1);
    f.componentRef.setInput('disabled', false);
    pad.clear();
    expect(pad.toPng()).toBeNull();
  });
});
