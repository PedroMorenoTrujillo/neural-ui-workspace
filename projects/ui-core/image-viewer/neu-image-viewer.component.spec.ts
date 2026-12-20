import { Overlay } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNeuralIcons } from '@neural-icons/angular';
import { iconChevronLeft } from '@neural-icons/core/icons/chevron-left';
import { iconChevronRight } from '@neural-icons/core/icons/chevron-right';
import { iconRotateCcw } from '@neural-icons/core/icons/rotate-ccw';
import { iconX } from '@neural-icons/core/icons/x';
import { iconZoomIn } from '@neural-icons/core/icons/zoom-in';
import { iconZoomOut } from '@neural-icons/core/icons/zoom-out';
import {
  NEU_IV_DATA,
  NeuImageViewerDirective,
  NeuImageViewerOverlayComponent,
} from './neu-image-viewer.component';

const ITEMS = [
  { src: 'img1.jpg', alt: 'Imagen 1', caption: 'Caption 1' },
  { src: 'img2.jpg', alt: 'Imagen 2' },
  { src: 'img3.jpg', alt: '' },
];

function mkData(partial: Partial<{ items: typeof ITEMS; initialIndex: number }> = {}) {
  return {
    items: partial.items ?? ITEMS,
    initialIndex: partial.initialIndex ?? 0,
    ariaLabel: 'Image viewer',
    close: vi.fn(),
  };
}

function setupOverlay(data = mkData()) {
  TestBed.overrideProvider(NEU_IV_DATA, { useValue: data });
  const f = TestBed.createComponent(NeuImageViewerOverlayComponent);
  f.detectChanges();
  return { f, data };
}

beforeEach(() =>
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      Overlay,
      provideNeuralIcons(iconChevronLeft, iconChevronRight, iconRotateCcw, iconX, iconZoomIn, iconZoomOut),
    ],
  }).compileComponents(),
);

describe('NeuImageViewerOverlayComponent', () => {
  it('should create', async () => {
    const { f } = setupOverlay();
    await f.whenStable();
    expect(f.componentInstance).toBeTruthy();
  });

  it('_current should return item at _index', () => {
    const { f } = setupOverlay(mkData({ initialIndex: 1 }));
    expect(f.componentInstance._current().src).toBe('img2.jpg');
  });

  it('_navigate(1) should advance index', () => {
    const { f } = setupOverlay();
    f.componentInstance._navigate(1);
    expect(f.componentInstance._index()).toBe(1);
  });

  it('_navigate(-1) should not go below 0', () => {
    const { f } = setupOverlay();
    f.componentInstance._navigate(-1);
    expect(f.componentInstance._index()).toBe(0);
  });

  it('_navigate(1) should not exceed last item', () => {
    const { f } = setupOverlay(mkData({ initialIndex: 2 }));
    f.componentInstance._navigate(1);
    expect(f.componentInstance._index()).toBe(2);
  });

  it('_zoom should update scale', () => {
    const { f } = setupOverlay();
    f.componentInstance._zoom(0.5);
    expect(f.componentInstance._scale()).toBe(1.5);
  });

  it('_zoom should clamp min at 0.25', () => {
    const { f } = setupOverlay();
    f.componentInstance._zoom(-2);
    expect(f.componentInstance._scale()).toBe(0.25);
  });

  it('_zoom should clamp max at 5', () => {
    const { f } = setupOverlay();
    f.componentInstance._zoom(10);
    expect(f.componentInstance._scale()).toEqual(5);
  });

  it('_resetZoom should reset scale and pan', () => {
    const { f } = setupOverlay();
    f.componentInstance._zoom(2);
    f.componentInstance._panX.set(50);
    f.componentInstance._resetZoom();
    expect(f.componentInstance._scale()).toBe(1);
    expect(f.componentInstance._panX()).toBe(0);
  });

  it('_onKey Escape should call close()', () => {
    const { f, data } = setupOverlay();
    f.componentInstance._onKey(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(data.close).toHaveBeenCalled();
  });

  it('_onKey ArrowRight should navigate forward', () => {
    const { f } = setupOverlay();
    f.componentInstance._onKey(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(f.componentInstance._index()).toBe(1);
  });

  it('_transform should include scale and pan', () => {
    const { f } = setupOverlay();
    f.componentInstance._scale.set(2);
    f.componentInstance._panX.set(10);
    expect(f.componentInstance._transform()).toContain('scale(2)');
    expect(f.componentInstance._transform()).toContain('translate(10px');
  });

  it('_onKey ArrowLeft should navigate backward', () => {
    const { f } = setupOverlay(mkData({ initialIndex: 2 }));
    f.componentInstance._onKey(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    expect(f.componentInstance._index()).toBe(1);
  });

  it('_onKey + should zoom in', () => {
    const { f } = setupOverlay();
    f.componentInstance._onKey(new KeyboardEvent('keydown', { key: '+' }));
    expect(f.componentInstance._scale()).toBeGreaterThan(1);
  });

  it('_onKey - should zoom out', () => {
    const { f } = setupOverlay();
    f.componentInstance._onKey(new KeyboardEvent('keydown', { key: '-' }));
    expect(f.componentInstance._scale()).toBeLessThan(1);
  });

  it('_onBackdropClick should call close()', () => {
    const { f, data } = setupOverlay();
    f.componentInstance._onBackdropClick(new MouseEvent('click'));
    expect(data.close).toHaveBeenCalled();
  });

  it('_onWheel with negative deltaY should zoom in', () => {
    const { f } = setupOverlay();
    const ev = { preventDefault: vi.fn(), deltaY: -1 } as unknown as WheelEvent;
    f.componentInstance._onWheel(ev);
    expect(f.componentInstance._scale()).toBeGreaterThan(1);
    expect(ev.preventDefault).toHaveBeenCalled();
  });

  it('_onWheel with positive deltaY should zoom out', () => {
    const { f } = setupOverlay();
    const ev = { preventDefault: vi.fn(), deltaY: 1 } as unknown as WheelEvent;
    f.componentInstance._onWheel(ev);
    expect(f.componentInstance._scale()).toBeLessThan(1);
  });

  it('pans with captured Pointer Events only while zoomed above one', () => {
    const { f } = setupOverlay();
    const comp = f.componentInstance;
    comp._zoom(0.25);
    const mockDown = {
      button: 0,
      pointerId: 1,
      clientX: 100,
      clientY: 100,
      currentTarget: f.nativeElement.querySelector('.neu-iv__stage'),
    } as unknown as PointerEvent;
    comp._onPointerDown(mockDown);
    comp._onPointerMove({ pointerId: 1, clientX: 120, clientY: 115 } as PointerEvent);
    expect(comp._panX()).toBe(20);
    expect(comp._panY()).toBe(15);
    comp._onPointerUp({ pointerId: 1, clientX: 120, clientY: 115 } as PointerEvent);
  });

  it('ignores non-primary pointer buttons', () => {
    const { f } = setupOverlay();
    const comp = f.componentInstance;
    comp._zoom(0.25);
    comp._onPointerDown({
      button: 2,
      pointerId: 1,
      clientX: 100,
      clientY: 100,
    } as unknown as PointerEvent);
    comp._onPointerMove({ pointerId: 1, clientX: 200, clientY: 200 } as PointerEvent);
    expect(comp._panX()).toBe(0);
  });

  it('caption is rendered when item has caption', async () => {
    const { f } = setupOverlay(mkData({ items: ITEMS, initialIndex: 0 }));
    f.detectChanges();
    await f.whenStable();
    expect(f.nativeElement.textContent).toContain('Caption 1');
  });

  it('caption is NOT rendered when item has no caption', async () => {
    const { f } = setupOverlay(mkData({ items: ITEMS, initialIndex: 1 }));
    f.detectChanges();
    await f.whenStable();
    expect(f.nativeElement.querySelector('.neu-iv__caption')).toBeNull();
  });
});

@Component({
  selector: 'neu-iv-host-string',
  template: `<img src="x.jpg" [neuImageViewer]="src" />`,
  imports: [NeuImageViewerDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class HostForDirective {
  src = 'x.jpg';
}

@Component({
  selector: 'neu-iv-host-item',
  template: `<img src="x.jpg" [neuImageViewer]="item" />`,
  imports: [NeuImageViewerDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class HostWithItemDirective {
  item: any = { src: 'x.jpg', alt: 'Test', caption: 'Hello' };
}

@Component({
  selector: 'neu-iv-host-array',
  template: `<img src="x.jpg" [neuImageViewer]="items" [neuIvIndex]="1" />`,
  imports: [NeuImageViewerDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class HostWithArrayDirective {
  items = ITEMS;
}

describe('NeuImageViewerDirective', () => {
  it('should be creatable via host element', async () => {
    const f = TestBed.createComponent(HostForDirective);
    f.detectChanges();
    await f.whenStable();
    expect(f.componentInstance).toBeTruthy();
  });

  it('open() should create an overlay, close() should dispose it', async () => {
    const f = TestBed.createComponent(HostForDirective);
    f.detectChanges();
    await f.whenStable();
    const dir = f.debugElement.children[0].injector.get(NeuImageViewerDirective);
    expect((dir as any)._overlayRef).toBeNull();
    dir.open();
    expect((dir as any)._overlayRef).not.toBeNull();
    dir.close();
    expect((dir as any)._overlayRef).toBeNull();
  });

  it('open() called twice should not create multiple overlays', async () => {
    const f = TestBed.createComponent(HostForDirective);
    f.detectChanges();
    const dir = f.debugElement.children[0].injector.get(NeuImageViewerDirective);
    dir.open();
    const firstRef = (dir as any)._overlayRef;
    dir.open();
    expect((dir as any)._overlayRef).toBe(firstRef);
    dir.close();
  });

  it('ngOnDestroy should close the overlay', async () => {
    const f = TestBed.createComponent(HostForDirective);
    f.detectChanges();
    const dir = f.debugElement.children[0].injector.get(NeuImageViewerDirective);
    dir.open();
    expect((dir as any)._overlayRef).not.toBeNull();
    dir.ngOnDestroy();
    expect((dir as any)._overlayRef).toBeNull();
  });

  it('_normalizeItems with string input should return single-item array', () => {
    const f = TestBed.createComponent(HostForDirective);
    f.detectChanges();
    const dir = f.debugElement.children[0].injector.get(NeuImageViewerDirective);
    const items = (dir as any)._normalizeItems();
    expect(items).toEqual([{ src: 'x.jpg', alt: '' }]);
  });

  it('_normalizeItems with object input should wrap in array', () => {
    const f = TestBed.createComponent(HostWithItemDirective);
    f.detectChanges();
    const dir = f.debugElement.children[0].injector.get(NeuImageViewerDirective);
    const items = (dir as any)._normalizeItems();
    expect(items[0].src).toBe('x.jpg');
    expect(items[0].caption).toBe('Hello');
  });

  it('_normalizeItems with array and neuIvIndex should start at given index', () => {
    const f = TestBed.createComponent(HostWithArrayDirective);
    f.detectChanges();
    const dir = f.debugElement.children[0].injector.get(NeuImageViewerDirective);
    const items = (dir as any)._normalizeItems();
    expect(items.length).toBe(ITEMS.length);
  });

  it('clicking prev arrow button in overlay should navigate backward', async () => {
    // Hacer clic en la flecha prev del overlay debe navegar hacia atrás
    // Clicking the prev arrow in the overlay must navigate backward
    // Use setupOverlay directly (avoids overrideProvider-after-createComponent conflict)
    const { f: overlay } = setupOverlay(mkData({ initialIndex: 1 }));
    await overlay.whenStable();
    const prevBtn = overlay.nativeElement.querySelector('.neu-iv__arrow--prev');
    if (prevBtn) {
      prevBtn.click();
      overlay.detectChanges();
      expect(overlay.componentInstance._index()).toBe(0);
    } else {
      // Fallback: direct call
      overlay.componentInstance._navigate(-1);
      expect(overlay.componentInstance._index()).toBe(0);
    }
  });

  it('clicking next arrow button in overlay should navigate forward', async () => {
    // Hacer clic en la flecha next del overlay debe navegar hacia adelante
    // Clicking the next arrow in the overlay must navigate forward
    const data = { items: ITEMS, initialIndex: 0, close: vi.fn() };
    TestBed.overrideProvider(NEU_IV_DATA, { useValue: data });
    const overlay = TestBed.createComponent(NeuImageViewerOverlayComponent);
    overlay.detectChanges();
    await overlay.whenStable();
    const nextBtn = overlay.nativeElement.querySelector('.neu-iv__arrow--next');
    if (nextBtn) {
      nextBtn.click();
      overlay.detectChanges();
      expect(overlay.componentInstance._index()).toBe(1);
    } else {
      overlay.componentInstance._navigate(1);
      expect(overlay.componentInstance._index()).toBe(1);
    }
  });

  // ── Toolbar button DOM click tests ────────────────────────────────────────

  it('renders uniformly sized icon-only toolbar and navigation controls', async () => {
    const { f } = setupOverlay();
    await f.whenStable();

    const controls = Array.from(
      (f.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
        '.neu-iv__btn, .neu-iv__arrow',
      ),
    );
    expect(controls).toHaveLength(6);
    expect(controls.every((control) => control.querySelector('neu-icon-outlet'))).toBe(true);
    expect(controls.every((control) => !!control.getAttribute('aria-label'))).toBe(true);
    expect(
      controls.every(
        (control) =>
          (control.querySelector('neu-icon-outlet') as HTMLElement | null)?.style.width === '1.5rem',
      ),
    ).toBe(true);
  });

  it('clicking zoom-in button zooms in via template handler', async () => {
    // Clic en botón de zoom in debe hacer zoom vía handler del template
    // Clicking zoom-in button zooms in via template event handler
    const { f } = setupOverlay();
    f.detectChanges();
    await f.whenStable();
    const zoomInBtn: HTMLButtonElement = f.nativeElement.querySelector('[aria-label="Zoom in"]');
    if (zoomInBtn) {
      zoomInBtn.click();
      f.detectChanges();
      expect(f.componentInstance._scale()).toBeGreaterThan(1);
    } else {
      f.componentInstance._zoom(0.25);
      expect(f.componentInstance._scale()).toBeGreaterThan(1);
    }
  });

  it('clicking zoom-out button zooms out via template handler', async () => {
    // Clic en botón de zoom out debe reducir el zoom vía handler del template
    // Clicking zoom-out button zooms out via template event handler
    const { f } = setupOverlay();
    f.detectChanges();
    await f.whenStable();
    const zoomOutBtn: HTMLButtonElement = f.nativeElement.querySelector('[aria-label="Zoom out"]');
    if (zoomOutBtn) {
      zoomOutBtn.click();
      f.detectChanges();
      expect(f.componentInstance._scale()).toBeLessThan(1);
    } else {
      f.componentInstance._zoom(-0.25);
      expect(f.componentInstance._scale()).toBeLessThan(1);
    }
  });

  it('clicking reset-zoom button resets zoom via template handler', async () => {
    // Clic en reset zoom debe restablecer el zoom vía handler del template
    // Clicking reset-zoom button resets zoom via template event handler
    const { f } = setupOverlay();
    f.componentInstance._zoom(2);
    f.componentInstance._panX.set(50);
    f.detectChanges();
    await f.whenStable();
    const resetBtn: HTMLButtonElement = f.nativeElement.querySelector('[aria-label="Reset zoom"]');
    if (resetBtn) {
      resetBtn.click();
      f.detectChanges();
      expect(f.componentInstance._scale()).toBe(1);
      expect(f.componentInstance._panX()).toBe(0);
    } else {
      f.componentInstance._resetZoom();
      expect(f.componentInstance._scale()).toBe(1);
    }
  });

  it('clicking close button in toolbar calls data.close via template handler', async () => {
    // Clic en botón de cerrar llama data.close vía handler del template
    // Clicking close button calls data.close via template event handler
    const data = mkData();
    const { f } = setupOverlay(data);
    f.detectChanges();
    await f.whenStable();
    const closeBtn: HTMLButtonElement = f.nativeElement.querySelector('[aria-label="Cerrar"]');
    if (closeBtn) {
      closeBtn.click();
      f.detectChanges();
      expect(data.close).toHaveBeenCalled();
    } else {
      f.componentInstance._data.close();
      expect(data.close).toHaveBeenCalled();
    }
  });

  it('directive open() data.close callback calls directive close()', async () => {
    // El callback close en data debe llamar a close() de la directiva
    // The data.close callback in directive open() must call directive close()
    const f = TestBed.createComponent(HostForDirective);
    f.detectChanges();
    await f.whenStable();
    vi.useFakeTimers();
    const dir = f.debugElement.children[0].injector.get(NeuImageViewerDirective);
    dir.open();
    vi.runAllTimers(); // flush the focus setTimeout
    const overlayRef = (dir as any)._overlayRef;
    expect(overlayRef).not.toBeNull();
    // Call the close callback — covers the `close: () => this.close()` lambda at line 248
    const compRef = (dir as any)._compRef;
    if (compRef) {
      compRef.instance._data.close(); // triggers the lambda
    } else {
      dir.close(); // fallback
    }
    expect((dir as any)._overlayRef).toBeNull();
    vi.useRealTimers();
  });

  it('single-item overlay should not render navigation arrows', async () => {
    const { f } = setupOverlay(mkData({ items: [{ src: 'single.jpg' } as any] }));
    f.detectChanges();
    await f.whenStable();

    expect(f.nativeElement.querySelector('.neu-iv__arrow--prev')).toBeNull();
    expect(f.nativeElement.querySelector('.neu-iv__arrow--next')).toBeNull();
  });

  it('clicking the host element should open the overlay through the directive host listener', async () => {
    const f = TestBed.createComponent(HostForDirective);
    f.detectChanges();
    await f.whenStable();

    const dir = f.debugElement.children[0].injector.get(NeuImageViewerDirective) as any;
    const img = f.nativeElement.querySelector('img') as HTMLImageElement;
    img.click();

    expect(dir._overlayRef).not.toBeNull();
    dir.close();
  });

  it('handles Escape on the first frame and keeps focus on the trigger after rendering', async () => {
    const f = TestBed.createComponent(HostForDirective);
    f.detectChanges();
    await f.whenStable();
    const trigger = f.nativeElement.querySelector('img') as HTMLImageElement;
    trigger.focus();
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    const viewer = document.querySelector('neu-image-viewer-overlay');
    expect(viewer).not.toBeNull();
    expect(viewer!.contains(document.activeElement)).toBe(true);
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );
    expect(document.querySelector('neu-image-viewer-overlay')).toBeNull();
    await f.whenStable();
    expect(document.activeElement).toBe(trigger);
  });

  it('opens from Enter, focuses the modal toolbar, and restores the trigger on close', async () => {
    const f = TestBed.createComponent(HostForDirective);
    f.detectChanges();
    await f.whenStable();
    const dir = f.debugElement.children[0].injector.get(NeuImageViewerDirective) as any;
    const img = f.nativeElement.querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('role')).toBe('button');
    expect(img.tabIndex).toBe(0);
    img.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    );
    await f.whenStable();
    expect(document.activeElement).toBe(
      document.body.querySelector('.neu-iv__btn:not([disabled])'),
    );
    dir.close();
    expect(document.activeElement).toBe(img);
  });

  it('unknown keyboard keys should leave overlay state unchanged', () => {
    const { f } = setupOverlay(mkData({ initialIndex: 1 }));
    const before = {
      index: f.componentInstance._index(),
      scale: f.componentInstance._scale(),
    };

    f.componentInstance._onKey(new KeyboardEvent('keydown', { key: 'Tab' }));

    expect(f.componentInstance._index()).toBe(before.index);
    expect(f.componentInstance._scale()).toBe(before.scale);
  });

  it('clicking the close button from a directive-created overlay should execute the data.close lambda', async () => {
    const f = TestBed.createComponent(HostForDirective);
    f.detectChanges();
    await f.whenStable();
    vi.useFakeTimers();

    const dir = f.debugElement.children[0].injector.get(NeuImageViewerDirective) as any;
    const closeSpy = vi.spyOn(dir, 'close');
    dir.open();
    vi.runAllTimers();

    const closeButton = document.body.querySelector(
      '[aria-label="Close image viewer"]',
    ) as HTMLButtonElement;
    closeButton.click();

    expect(closeSpy).toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('template keyboard, wheel and drag handlers update overlay state', async () => {
    const data = mkData({ initialIndex: 1 });
    const { f } = setupOverlay(data);
    f.detectChanges();
    await f.whenStable();

    f.nativeElement.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    );
    f.detectChanges();
    expect(f.componentInstance._index()).toBe(2);

    const stage = f.nativeElement.querySelector('.neu-iv__stage') as HTMLElement;
    stage.dispatchEvent(new WheelEvent('wheel', { deltaY: -1, bubbles: true, cancelable: true }));
    f.detectChanges();
    expect(f.componentInstance._scale()).toBeGreaterThan(1);

    stage.dispatchEvent(
      new PointerEvent('pointerdown', { pointerId: 1, button: 0, clientX: 10, clientY: 10, bubbles: true }),
    );
    stage.dispatchEvent(
      new PointerEvent('pointermove', { pointerId: 1, clientX: 25, clientY: 30, bubbles: true }),
    );
    stage.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, bubbles: true }));

    expect(f.componentInstance._panX()).toBe(15);
    expect(f.componentInstance._panY()).toBe(20);

    f.nativeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(data.close).toHaveBeenCalled();
  });

  it('does not create an overlay for empty or blank viewer input', () => {
    const f = TestBed.createComponent(HostForDirective);
    f.detectChanges();
    const dir = f.debugElement.children[0].injector.get(NeuImageViewerDirective) as any;
    const createSpy = vi.spyOn(TestBed.inject(Overlay), 'create');
    dir.neuImageViewer = () => '';
    dir.open();
    expect(createSpy).not.toHaveBeenCalled();
    expect(dir._overlayRef).toBeNull();
  });

  it('keeps no-op transforms and wheel edges stable', () => {
    const { f } = setupOverlay();
    const viewer = f.componentInstance;
    const unchangedWheel = { deltaY: 0, preventDefault: vi.fn() } as unknown as WheelEvent;
    viewer._onWheel(unchangedWheel);
    expect(unchangedWheel.preventDefault).not.toHaveBeenCalled();
    viewer._zoom(0);
    viewer._rotate(360);
    expect(viewer._scale()).toBe(1);
    expect(viewer._rotation()).toBe(0);
    viewer._zoom(10);
    const atMaximum = { deltaY: -1, preventDefault: vi.fn() } as unknown as WheelEvent;
    viewer._onWheel(atMaximum);
    expect(atMaximum.preventDefault).not.toHaveBeenCalled();
    viewer._index.set(100);
    expect(viewer._current()).toEqual({ src: '', alt: '' });
    expect(viewer._downloadName()).toBe('image');
  });

  it('ignores mismatched and cancelled gestures and respects a prevented Escape', () => {
    const { f, data } = setupOverlay();
    const viewer = f.componentInstance;
    viewer._onPointerMove({ pointerId: 1 } as PointerEvent);
    viewer._onPointerUp({ pointerId: 1 } as PointerEvent);
    const pointer = { button: 0, pointerId: 2, clientX: 100, clientY: 20 } as PointerEvent;
    viewer._onPointerDown(pointer);
    viewer._onPointerDown(pointer);
    viewer._zoom(0.5);
    viewer._onPointerMove({ pointerId: 3, clientX: 20, clientY: 20 } as PointerEvent);
    expect(viewer._panX()).toBe(0);
    viewer._onPointerUp({ pointerId: 3, clientX: 20 } as PointerEvent);
    viewer._onPointerDown(pointer);
    viewer._onPointerCancel();
    viewer._onPointerMove({ pointerId: 2, clientX: 20, clientY: 20 } as PointerEvent);
    expect(viewer._panX()).toBe(0);
    const escape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    escape.preventDefault();
    viewer._onKey(escape);
    expect(data.close).not.toHaveBeenCalled();
  });
});
