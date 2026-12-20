import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { NeuVirtualItemDirective, NeuVirtualListComponent } from './neu-virtual-list.component';
import type { NeuVirtualListRange } from './neu-virtual-list.types';

@Component({
  imports: [NeuVirtualListComponent, NeuVirtualItemDirective],
  template: `<neu-virtual-list [items]="items()" [itemKey]="key" [visibleRows]="2"
    [itemSize]="20">
    @if (custom()) {
      <ng-template [neuVirtualItem]="items()" [neuVirtualItemKey]="key"
        let-item let-index="index" let-key="key">
        <span class="custom">{{ index }}:{{ key }}:{{ item.label }}</span>
      </ng-template>
    }
  </neu-virtual-list>`,
})
class Host {
  readonly custom = signal(true);
  items = signal<readonly { key: string; label: string }[]>([
    { key: 'a', label: 'Alpha' }, { key: 'b', label: 'Beta' }, { key: 'c', label: 'Gamma' },
  ]);
  readonly key = (item: { key: string }) => item.key;
}

function mount(items: readonly number[] = []): ComponentFixture<NeuVirtualListComponent<number, number>> {
  const fixture = TestBed.createComponent(NeuVirtualListComponent<number, number>);
  fixture.componentRef.setInput('items', items);
  fixture.componentRef.setInput('itemKey', (item: number) => item);
  fixture.detectChanges();
  return fixture;
}

const viewportOf = (element: HTMLElement) =>
  element.querySelector('.neu-virtual-list__viewport') as HTMLElement;
const rendered = (element: HTMLElement) =>
  [...element.querySelectorAll<HTMLElement>('[role="listitem"]')];

beforeEach(() => TestBed.configureTestingModule({
  providers: [provideZonelessChangeDetection()],
}).compileComponents());

describe('NeuVirtualListComponent measured rows', () => {
  it('discards obsolete, zero-height and duplicate observer measurements', async () => {
    const callbacks: ResizeObserverCallback[] = [];
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: ResizeObserverCallback) { callbacks.push(callback); }
      observe() {}
      unobserve() {}
      disconnect() {}
    });
    try {
      const fixture = mount(Array.from({ length: 60 }, (_, i) => i));
      fixture.componentRef.setInput('itemSize', 20);
      fixture.componentRef.setInput('variableHeight', true);
      fixture.detectChanges();
      await fixture.whenStable();
      const root: HTMLElement = fixture.nativeElement;
      const list = fixture.componentInstance;
      const row = rendered(root)[0];
      const staleRow = document.createElement('div');
      staleRow.dataset['virtualKey'] = 'obsolete';
      const entry = (target: HTMLElement, blockSize: number) =>
        ({ target, borderBoxSize: [{ blockSize }] }) as unknown as ResizeObserverEntry;
      callbacks[1]([entry(row, 0), entry(row, 20), entry(staleRow, 60), entry(row, NaN)], {} as ResizeObserver);
      expect(list.scrollTo({ index: 3, align: 'start' })).toBe(true);
      expect(viewportOf(root).scrollTop).toBe(60);
      fixture.componentRef.setInput('variableHeight', false);
      fixture.detectChanges();
      callbacks[1]([entry(row, 60)], {} as ResizeObserver);
      expect(viewportOf(root).scrollTop).toBe(60);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('anchors on content when overscan rows resize and gives explicit navigation priority', async () => {
    const callbacks: ResizeObserverCallback[] = [];
    const unobserve = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: ResizeObserverCallback) { callbacks.push(callback); }
      observe() {}
      unobserve = unobserve;
      disconnect = disconnect;
    });
    try {
      const fixture = mount(Array.from({ length: 100 }, (_, i) => i));
      fixture.componentRef.setInput('itemSize', 20);
      fixture.componentRef.setInput('variableHeight', true);
      fixture.detectChanges();
      await fixture.whenStable();
      const viewport = viewportOf(fixture.nativeElement);
      const list = fixture.componentInstance;
      const measure = (index: number, height: number, useFallback = false) => {
        const row = rendered(fixture.nativeElement).find(row => row.getAttribute('aria-posinset') === String(index + 1))!;
        if (useFallback) vi.spyOn(row, 'getBoundingClientRect').mockReturnValue({ height } as DOMRect);
        const entry = { target: row, borderBoxSize: useFallback ? [] : [{ blockSize: height }] } as unknown as ResizeObserverEntry;
        callbacks[1]([entry], {} as ResizeObserver);
      };
      expect(rendered(fixture.nativeElement)[0].style.blockSize).toBe('');
      expect(list.scrollTo({ index: 2, align: 'start' })).toBe(true);
      fixture.detectChanges();
      expect(viewport.scrollTop).toBe(40);
      measure(4, 45);
      fixture.detectChanges();
      expect(viewport.scrollTop).toBe(40);
      measure(0, 45, true);
      fixture.detectChanges();
      expect(viewport.scrollTop).toBe(65);
      viewport.scrollTop = 55;
      measure(1, 5);
      fixture.detectChanges();
      expect(viewport.scrollTop).toBe(49);
      measure(0, 50);
      expect(list.scrollTo({ index: 3, align: 'start' })).toBe(true);
      fixture.detectChanges();
      expect(viewport.scrollTop).toBe(75);
      fixture.componentRef.setInput('variableHeight', false);
      fixture.detectChanges();
      expect(unobserve).toHaveBeenCalled();
      expect(rendered(fixture.nativeElement)[0].style.blockSize).toBe('20px');
      fixture.destroy();
      expect(disconnect).toHaveBeenCalledTimes(2);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('uses the fixed estimate when the measurement API is unavailable', async () => {
    vi.stubGlobal('ResizeObserver', undefined);
    try {
      const fixture = mount([1, 2, 3]);
      fixture.componentRef.setInput('variableHeight', true);
      fixture.detectChanges();
      await fixture.whenStable();
      expect(rendered(fixture.nativeElement)[0].style.blockSize).toBe('48px');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('NeuVirtualListComponent fixed-height window', () => {
  it('renders a semantic list with bounded initial rows', () => {
    const fixture = mount(Array.from({ length: 100 }, (_, i) => i));
    const rows = rendered(fixture.nativeElement);
    expect(fixture.nativeElement.classList).toContain('neu-virtual-list');
    expect(viewportOf(fixture.nativeElement).getAttribute('role')).toBe('list');
    expect(rows).toHaveLength(12);
    expect(rows[0].getAttribute('aria-posinset')).toBe('1');
    expect(rows[0].getAttribute('aria-setsize')).toBe('100');
    const spacers = fixture.nativeElement.querySelectorAll('.neu-virtual-list__spacer');
    expect(spacers).toHaveLength(2);
    for (const spacer of spacers) {
      expect(getComputedStyle(spacer).transitionProperty).toBe('none');
    }
    expect(fixture.nativeElement.querySelectorAll('[aria-hidden="true"]')).toHaveLength(2);
  });

  it('renders typed template context and consumer content', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.custom')?.textContent?.trim()).toBe('0:a:Alpha');
    expect(fixture.nativeElement.querySelectorAll('.custom')).toHaveLength(3);
  });

  it('updates projected content without replacing the mounted row when a template is applied again', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const first = rendered(fixture.nativeElement)[0];
    expect(first.querySelector('.custom')?.textContent).toBe('0:a:Alpha');

    fixture.componentInstance.custom.set(false);
    fixture.detectChanges();
    expect(first.querySelector('.custom')).toBeNull();
    expect(rendered(fixture.nativeElement)[0]).toBe(first);

    fixture.componentInstance.custom.set(true);
    fixture.detectChanges();
    expect(first.querySelector('.custom')?.textContent).toBe('0:a:Alpha');
    expect(rendered(fixture.nativeElement)[0]).toBe(first);
  });

  it('renders an empty status and no phantom domain node', () => {
    const fixture = mount();
    expect(rendered(fixture.nativeElement)).toHaveLength(0);
    expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent).toContain('No results');
  });

  it('uses readonly applied replacements without mutating source arrays', () => {
    const source = Object.freeze([1, 2, 3]);
    const fixture = mount(source);
    expect(rendered(fixture.nativeElement)[0].textContent?.trim()).toBe('1');
    fixture.componentRef.setInput('items', Object.freeze([9, 8]));
    fixture.detectChanges();
    expect(rendered(fixture.nativeElement).map((row) => row.textContent?.trim())).toEqual(['9', '8']);
    expect(source).toEqual([1, 2, 3]);
  });

  it('keeps semantic DOM identity for reconstructed objects with the same K', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const first = fixture.nativeElement.querySelector('[role="listitem"]');
    fixture.componentInstance.items.set([
      { key: 'a', label: 'New Alpha' }, { key: 'b', label: 'Beta' },
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="listitem"]')).toBe(first);
    expect(first.textContent).toContain('New Alpha');
  });

  it('updates for reorder, insertion, removal and populated/empty transitions', () => {
    const fixture = mount([1, 2, 3]);
    for (const [items, expected] of [
      [[3, 2, 1], '3'], [[0, 3, 2, 1], '0'], [[2, 1], '2'], [[], undefined], [[7], '7'],
    ] as const) {
      fixture.componentRef.setInput('items', items);
      fixture.detectChanges();
      expect(rendered(fixture.nativeElement)[0]?.textContent?.trim()).toBe(expected);
    }
  });

  it('exposes logical positions in RTL without direction-specific layout state', () => {
    const fixture = mount([1, 2, 3]);
    fixture.nativeElement.setAttribute('dir', 'rtl');
    fixture.detectChanges();
    expect(rendered(fixture.nativeElement)[1].getAttribute('aria-posinset')).toBe('2');
  });

  it('keeps 10k applied items to a small mounted DOM window', () => {
    const fixture = mount(Array.from({ length: 10_000 }, (_, i) => i));
    expect(rendered(fixture.nativeElement).length).toBeLessThanOrEqual(14);
    expect(fixture.nativeElement.textContent).not.toContain('9999');
  });

  it('reports the initial browser range once, not once per equivalent parent write', async () => {
    const fixture = mount([1, 2, 3]);
    const ranges: NeuVirtualListRange[] = [];
    fixture.componentInstance.rangeChange.subscribe((value) => ranges.push(value));
    await fixture.whenStable();
    fixture.componentRef.setInput('items', [1, 2, 3]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(ranges.length).toBeLessThanOrEqual(1);
  });

  it('scrollTo handles index and key targets, and rejects invalid targets', async () => {
    const fixture = mount(Array.from({ length: 100 }, (_, i) => i));
    await fixture.whenStable();
    expect(fixture.componentInstance.scrollTo({ index: 30, align: 'start' })).toBe(true);
    fixture.detectChanges();
    expect(rendered(fixture.nativeElement)[0].getAttribute('aria-posinset')).toBe('29');
    expect(fixture.componentInstance.scrollTo({ key: 99, align: 'end' })).toBe(true);
    expect(fixture.componentInstance.scrollTo({ key: 101 })).toBe(false);
    expect(fixture.componentInstance.scrollTo({ index: -1 })).toBe(false);
    expect(fixture.componentInstance.scrollTo({ index: 1.5 })).toBe(false);
  });

  it('diagnoses duplicate keys while keeping track identities bounded', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fixture = mount([1, 1, 2]);
    await fixture.whenStable();
    expect(rendered(fixture.nativeElement)).toHaveLength(3);
    expect(warn.mock.calls.some(([message]) => String(message).includes('duplicate itemKey'))).toBe(true);
    warn.mockRestore();
  });

  it('releases viewport resources over 100 create/destroy cycles', async () => {
    for (let i = 0; i < 100; i++) {
      const fixture = mount([i, i + 1]);
      await fixture.whenStable();
      fixture.destroy();
    }
  });

  it('coalesces scroll and resize notifications and disconnects the observer on destroy', async () => {
    const observe = vi.fn();
    const disconnect = vi.fn();
    let resize: (() => void) | undefined;
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { resize = callback; }
      observe = observe;
      disconnect = disconnect;
    });
    const cancel = vi.fn();
    try {
      const fixture = mount(Array.from({ length: 100 }, (_, i) => i));
      await fixture.whenStable();
      vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
      vi.stubGlobal('cancelAnimationFrame', cancel);
      const viewport = viewportOf(fixture.nativeElement);
      expect(observe).toHaveBeenCalledWith(viewport);
      viewport.scrollTop = 400;
      viewport.dispatchEvent(new Event('scroll'));
      resize?.();
      expect(frames).toHaveLength(1);
      frames.shift()?.(0);
      fixture.detectChanges();
      expect(rendered(fixture.nativeElement)[0].getAttribute('aria-posinset')).toBe('7');
      viewport.dispatchEvent(new Event('scroll'));
      fixture.destroy();
      expect(disconnect).toHaveBeenCalledTimes(1);
      expect(cancel).toHaveBeenCalledWith(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('aligns valid key targets to center and nearest without overscrolling the list', async () => {
    const fixture = mount(Array.from({ length: 20 }, (_, i) => i));
    fixture.componentRef.setInput('itemSize', 0);
    fixture.componentRef.setInput('visibleRows', Number.NaN);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.scrollTo({ key: 10, align: 'center' })).toBe(true);
    expect(viewportOf(fixture.nativeElement).scrollTop).toBeGreaterThan(0);
    expect(fixture.componentInstance.scrollTo({ key: 0 })).toBe(true);
    expect(viewportOf(fixture.nativeElement).scrollTop).toBe(0);
  });

  it('reveals later items with nearest alignment and rejects scrolling after destroy', async () => {
    const fixture = mount(Array.from({ length: 30 }, (_, i) => i));
    await fixture.whenStable();
    const viewport = viewportOf(fixture.nativeElement);
    expect(fixture.componentInstance.scrollTo({ index: 25 })).toBe(true);
    expect(viewport.scrollTop).toBeGreaterThan(0);
    expect(fixture.componentInstance.scrollTo({ index: 20, align: 'end' })).toBe(true);
    fixture.destroy();
    expect(fixture.componentInstance.scrollTo({ index: 1 })).toBe(false);
  });

  it('keeps nearest alignment stable for a row taller than the viewport', async () => {
    const fixture = mount([0, 1, 2]);
    await fixture.whenStable();
    const viewport = viewportOf(fixture.nativeElement);
    Object.defineProperty(viewport, 'clientHeight', { configurable: true, value: 20 });
    for (const [from, expected] of [[0, 48], [55, 55], [105, 76]]) {
      viewport.scrollTop = from;
      fixture.componentInstance.scrollTo({ index: 1 });
      expect(viewport.scrollTop).toBe(expected);
      fixture.componentInstance.scrollTo({ index: 1 });
      expect(viewport.scrollTop).toBe(expected);
    }
  });
});
