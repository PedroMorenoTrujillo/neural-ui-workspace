import { DOCUMENT } from '@angular/common';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { NeuSectionNavDirective } from './neu-section-nav.directive';

@Component({
  imports: [NeuSectionNavDirective],
  template: `
    <nav [neuSectionNav]="ids()" [sectionScrollRoot]="scrollRoot()" [sectionOffset]="offset()"></nav>
    <section id="section-nav-outside">Outside the panel</section>
    <div class="section-nav-scroll-root">
      <section id="section-nav-first">First</section>
      <section id="section-nav-middle">Middle</section>
      <section id="section-nav-last">Last</section>
      <section id="section-nav-hidden" hidden>Hidden</section>
    </div>
  `,
})
class SectionNavHost {
  readonly ids = signal<readonly string[]>([
    'section-nav-last', 'section-nav-first', 'section-nav-middle',
  ]);
  readonly scrollRoot = signal<HTMLElement | null>(null);
  readonly offset = signal(0);
}

@Component({
  imports: [NeuSectionNavDirective],
  template: `<nav [neuSectionNav]="[]"></nav>`,
  providers: [{ provide: DOCUMENT, useFactory: () => document.implementation.createHTMLDocument() }],
})
class DetachedSectionNavHost {}

function mount() {
  const fixture = TestBed.createComponent(SectionNavHost);
  const host = fixture.componentInstance;
  const element: HTMLElement = fixture.nativeElement;
  fixture.detectChanges();
  const directive = fixture.debugElement.query(By.directive(NeuSectionNavDirective))
    .injector.get(NeuSectionNavDirective);
  return {
    fixture,
    host,
    directive,
    panel: element.querySelector<HTMLElement>('.section-nav-scroll-root')!,
    target: (name: string) => element.querySelector<HTMLElement>(`#section-nav-${name}`)!,
  };
}

function mockGeometry(element: HTMLElement, initialTop: number, visible = true) {
  let top = initialTop;
  vi.spyOn(element, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, top, 300, 30));
  vi.spyOn(element, 'getClientRects').mockReturnValue({
    length: visible ? 1 : 0,
  } as DOMRectList);
  return (value: number) => { top = value; };
}

function mockFrames() {
  let next = 0;
  const pending = new Map<number, FrameRequestCallback>();
  const request = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    pending.set(++next, callback);
    return next;
  });
  const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
    pending.delete(id);
  });
  return {
    pending,
    request,
    cancel,
    flush() {
      for (const [id, callback] of pending) {
        pending.delete(id);
        callback(0);
      }
    },
  };
}

function mockObserver() {
  const observe = vi.fn();
  const unobserve = vi.fn();
  const disconnect = vi.fn();
  let resize: (() => void) | undefined;
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) { resize = callback; }
    observe = observe;
    unobserve = unobserve;
    disconnect = disconnect;
  });
  return { observe, unobserve, disconnect, resize: () => resize?.() };
}

afterEach(() => {
  TestBed.resetTestingModule();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('NeuSectionNavDirective', () => {
  it('chooses by visual position, respects a fixed header offset and coalesces scroll, resize and hash updates', () => {
    const frames = mockFrames();
    const observer = mockObserver();
    const { directive, host, target, fixture } = mount();
    mockGeometry(target('first'), 50);
    const moveMiddle = mockGeometry(target('middle'), 90);
    mockGeometry(target('last'), 180);

    frames.flush();
    expect(directive.activeSection()).toBe('section-nav-first');
    expect(observer.observe).toHaveBeenCalledWith(document.documentElement);
    expect(observer.observe).toHaveBeenCalledWith(target('last'));

    moveMiddle(18);
    window.dispatchEvent(new Event('scroll'));
    window.dispatchEvent(new Event('hashchange'));
    window.dispatchEvent(new Event('resize'));
    observer.resize();
    expect(frames.pending.size).toBe(1);
    frames.flush();
    expect(directive.activeSection()).toBe('section-nav-middle');

    // The offset can make the next heading active before it reaches the viewport top.
    mockGeometry(target('first'), -40);
    moveMiddle(90);
    window.dispatchEvent(new Event('scroll'));
    frames.flush();
    expect(directive.activeSection()).toBe('section-nav-first');
    host.offset.set(90);
    fixture.detectChanges();
    frames.flush();
    expect(directive.activeSection()).toBe('section-nav-middle');
    expect(observer.disconnect).toHaveBeenCalledOnce();
  });

  it('ignores hidden, missing, and out-of-panel sections and selects the short final section at the bottom', () => {
    const frames = mockFrames();
    const observer = mockObserver();
    const { directive, host, target, fixture, panel } = mount();
    Object.defineProperties(panel, {
      clientTop: { value: 4 },
      clientHeight: { value: 100 },
      scrollHeight: { value: 140 },
    });
    mockGeometry(panel, 100);
    mockGeometry(target('first'), 82);
    mockGeometry(target('middle'), 115);
    mockGeometry(target('last'), 145);
    mockGeometry(target('outside'), 112);
    mockGeometry(target('hidden'), 114, false);
    host.scrollRoot.set(panel);
    host.offset.set(10);
    host.ids.set([...host.ids(), 'section-nav-missing', 'section-nav-outside', 'section-nav-hidden']);
    fixture.detectChanges();

    frames.flush();
    expect(directive.activeSection()).toBe('section-nav-middle');
    expect(observer.observe).toHaveBeenCalledWith(panel);
    expect(observer.observe).not.toHaveBeenCalledWith(target('outside'));
    panel.scrollTop = 39;
    window.dispatchEvent(new Event('scroll'));
    expect(frames.pending.size).toBe(0);
    panel.dispatchEvent(new Event('scroll'));
    frames.flush();
    expect(directive.activeSection()).toBe('section-nav-last');
  });

  it('updates after sections move or are replaced without waiting for scroll or resize', async () => {
    const frames = mockFrames();
    const observer = mockObserver();
    const { directive, host, target, fixture, panel } = mount();
    const first = target('first');
    const middle = target('middle');
    mockGeometry(panel, 0);
    const moveFirst = mockGeometry(first, 0);
    const moveMiddle = mockGeometry(middle, 30);
    mockGeometry(target('last'), 60);
    host.scrollRoot.set(panel);
    fixture.detectChanges();
    frames.flush();
    expect(directive.activeSection()).toBe(first.id);

    panel.prepend(middle);
    moveFirst(30);
    moveMiddle(0);
    await vi.waitFor(() => expect(frames.pending.size).toBe(1));
    frames.flush();
    expect(directive.activeSection()).toBe(middle.id);

    const replacement = document.createElement('section');
    replacement.id = middle.id;
    mockGeometry(replacement, 45);
    middle.replaceWith(replacement);
    await vi.waitFor(() => expect(frames.pending.size).toBe(1));
    frames.flush();
    expect(observer.unobserve).toHaveBeenCalledWith(middle);
    expect(observer.observe).toHaveBeenCalledWith(replacement);
    expect(directive.activeSection()).toBe(first.id);
  });

  it('treats a negative or nonfinite offset as zero and returns null for an empty target list', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const frames = mockFrames();
    const { directive, host, target, fixture } = mount();
    mockGeometry(target('first'), -80);
    mockGeometry(target('middle'), 1);
    mockGeometry(target('last'), 50);

    for (const offset of [-14, Number.NaN]) {
      host.offset.set(offset);
      fixture.detectChanges();
      frames.flush();
      expect(directive.activeSection()).toBe('section-nav-middle');
    }

    host.ids.set(['section-nav-missing']);
    fixture.detectChanges();
    frames.flush();
    expect(directive.activeSection()).toBeNull();
  });

  it('releases scroll listeners, the observer, and any pending frame when destroyed', () => {
    const frames = mockFrames();
    const observer = mockObserver();
    const { directive, fixture, target } = mount();
    mockGeometry(target('first'), 0);
    frames.flush();
    const active = directive.activeSection();

    window.dispatchEvent(new Event('scroll'));
    const [frameId, lateCallback] = [...frames.pending.entries()][0]!;
    const requestCount = frames.request.mock.calls.length;
    fixture.destroy();
    expect(observer.disconnect).toHaveBeenCalledOnce();
    expect(frames.cancel).toHaveBeenCalledWith(frameId);

    window.dispatchEvent(new Event('scroll'));
    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('hashchange'));
    expect(frames.request).toHaveBeenCalledTimes(requestCount);
    lateCallback(0);
    expect(directive.activeSection()).toBe(active);
  });

  it('leaves navigation inactive when its document has no browser view', () => {
    const observer = mockObserver();
    const frames = mockFrames();
    const fixture = TestBed.createComponent(DetachedSectionNavHost);
    fixture.detectChanges();
    frames.flush();
    const directive = fixture.debugElement.query(By.directive(NeuSectionNavDirective))
      .injector.get(NeuSectionNavDirective);
    expect(observer.observe).not.toHaveBeenCalled();
    expect(directive.activeSection()).toBeNull();
  });
});
