import { DOCUMENT } from '@angular/common';
import { afterRenderEffect, DestroyRef, Directive, inject, input, signal } from '@angular/core';

/** Tracks the section crossing the top of the document or a scrollable panel. */
@Directive({
  selector: 'nav[neuSectionNav]',
  exportAs: 'neuSectionNav',
})
export class NeuSectionNavDirective {
  readonly neuSectionNav = input.required<readonly string[]>();
  readonly sectionScrollRoot = input<HTMLElement | null>(null);
  readonly sectionOffset = input(0);

  private readonly current = signal<string | null>(null);
  readonly activeSection = this.current.asReadonly();

  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterRenderEffect((onCleanup) => {
      const root = this.sectionScrollRoot();
      const ids = this.neuSectionNav();
      const offset = this.sectionOffset();
      const view = this.document.defaultView;
      if (!view) return;
      let frame: number | null = null;
      const container = root ?? this.document.documentElement;
      let observed = new Set<Element>();
      const update = () => {
        frame = null;
        if (this.destroyRef.destroyed) return;
        const top = root ? root.getBoundingClientRect().top + root.clientTop : 0;
        const boundary = top + Math.max(0, Number.isFinite(offset) ? offset : 0) + 1;
        const nextObserved = observer ? new Set<Element>([container]) : null;
        const targets = ids.flatMap(id => {
          const element = this.document.getElementById(id);
          if (!element || (root && !root.contains(element))) return [];
          nextObserved?.add(element);
          return element.getClientRects().length ? [{ id, top: element.getBoundingClientRect().top }] : [];
        }).sort((a, b) => a.top - b.top);
        if (observer && nextObserved) {
          for (const element of observed) {
            if (!nextObserved.has(element)) observer.unobserve(element);
          }
          for (const element of nextObserved) {
            if (!observed.has(element)) observer.observe(element);
          }
          observed = nextObserved;
        }
        const scroller = root ?? this.document.scrollingElement;
        const atEnd = scroller && scroller.scrollHeight > scroller.clientHeight &&
          scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop <= 1;
        const active = atEnd ? targets.at(-1) : targets.filter(target => target.top <= boundary).at(-1) ?? targets[0];
        this.current.set(active?.id ?? null);
      };
      const schedule = () => { frame ??= view.requestAnimationFrame(update); };
      const source = root ?? view;
      source.addEventListener('scroll', schedule, { passive: true });
      view.addEventListener('resize', schedule);
      view.addEventListener('hashchange', schedule);
      const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
      // Reordering a section changes its position without necessarily resizing it.
      const structure = typeof MutationObserver !== 'undefined' ? new MutationObserver(schedule) : null;
      structure?.observe(container, { subtree: true, childList: true, attributeFilter: ['id'] });
      schedule();
      onCleanup(() => {
        source.removeEventListener('scroll', schedule);
        view.removeEventListener('resize', schedule);
        view.removeEventListener('hashchange', schedule);
        observer?.disconnect();
        structure?.disconnect();
        if (frame !== null) view.cancelAnimationFrame(frame);
      });
    });
  }
}
