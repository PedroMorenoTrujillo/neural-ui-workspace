import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender, afterRenderEffect, Component, computed, contentChild, DestroyRef,
  Directive, ElementRef, inject, input, isDevMode, output, signal, TemplateRef,
  viewChild, viewChildren, ViewEncapsulation,
} from '@angular/core';
import { duplicateVirtualListKeys, keyToken, projectMeasuredVirtualWindow, projectVirtualWindow } from './neu-virtual-list.engine';
import type {
  NeuVirtualItemContext, NeuVirtualListKey, NeuVirtualListRange, NeuVirtualListScrollTarget,
} from './neu-virtual-list.types';

@Directive({ selector: 'ng-template[neuVirtualItem]', standalone: true })
export class NeuVirtualItemDirective<T, K extends NeuVirtualListKey = NeuVirtualListKey> {
  /** [neuVirtualItem]="items" acts as a typing witness for consumer templates. */
  readonly neuVirtualItem = input<readonly T[] | undefined>();
  /** Optional key witness preserves the exact K type in the template context. */
  readonly neuVirtualItemKey = input<((item: T) => K) | undefined>();
  readonly templateRef = inject<TemplateRef<NeuVirtualItemContext<T, K>>>(TemplateRef);

  static ngTemplateContextGuard<T, K extends NeuVirtualListKey>(
    _directive: NeuVirtualItemDirective<T, K>, context: unknown,
  ): context is NeuVirtualItemContext<T, K> {
    return true;
  }
}

interface RenderedItem<T, K extends NeuVirtualListKey> {
  readonly item: T;
  readonly index: number;
  readonly track: string;
  readonly context: NeuVirtualItemContext<T, K>;
}

@Component({
  selector: 'neu-virtual-list',
  imports: [NgTemplateOutlet],
  encapsulation: ViewEncapsulation.None,
  host: { class: 'neu-virtual-list' },
  template: `
    <div #viewport class="neu-virtual-list__viewport" role="list" tabindex="0"
      [style.block-size.px]="viewportBlockSize()" [style.overflow-anchor]="measureRows() ? 'none' : null">
      <div class="neu-virtual-list__spacer" aria-hidden="true"
        [style.block-size.px]="window().topSpacer"></div>
      @for (row of renderedItems(); track row.track) {
        <div #measuredRow class="neu-virtual-list__item" role="listitem"
          [attr.data-virtual-key]="row.track"
          [attr.aria-posinset]="row.index + 1"
          [attr.aria-setsize]="items().length"
          [style.block-size.px]="measureRows() ? null : window().itemSize">
          @if (itemTemplate(); as projected) {
            <ng-container [ngTemplateOutlet]="projected.templateRef"
              [ngTemplateOutletContext]="row.context" />
          } @else {
            {{ row.item }}
          }
        </div>
      }
      <div class="neu-virtual-list__spacer" aria-hidden="true"
        [style.block-size.px]="window().bottomSpacer"></div>
    </div>
    @if (items().length === 0) {
      <div class="neu-virtual-list__empty" role="status">{{ emptyLabel() }}</div>
    }
  `,
  styleUrl: './neu-virtual-list.component.scss',
})
export class NeuVirtualListComponent<T, K extends NeuVirtualListKey = string> {
  readonly items = input<readonly T[]>([]);
  readonly itemSize = input(48);
  readonly visibleRows = input(10);
  readonly itemKey = input.required<(item: T) => K>();
  readonly emptyLabel = input('No results');
  /** Measure rendered rows. itemSize is used as the initial height estimate. */
  readonly variableHeight = input(false);
  /** Intersecting viewport range; [start, end), excluding overscan. */
  readonly rangeChange = output<NeuVirtualListRange>();

  /* v8 ignore start -- Angular generates the viewQuery factory; viewport measurement is tested. */
  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>('viewport');
  /* v8 ignore stop */
  private readonly rows = viewChildren<ElementRef<HTMLElement>>('measuredRow');
  /* v8 ignore start -- Angular generates the contentQueries factory; item projection is tested. */
  protected readonly itemTemplate = contentChild(NeuVirtualItemDirective<T, K>);
  /* v8 ignore stop */
  private readonly destroyRef = inject(DestroyRef);
  private readonly scrollTop = signal(0);
  private readonly measuredHeight = signal<number | null>(null);
  private readonly browserActive = signal(false);
  protected readonly measureRows = computed(() => this.variableHeight() &&
    (!this.browserActive() || typeof ResizeObserver !== 'undefined'));
  private readonly heights = signal<ReadonlyMap<string, number>>(new Map());
  private readonly rowTracks = computed(() => this.items().map((item, index) => this.rowTrack(item, index)));
  private rowObserver: ResizeObserver | null = null;
  private pendingAnchor: number | null = null;
  private pendingFrame: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private removeScrollListener: (() => void) | null = null;
  private lastEmittedRange: NeuVirtualListRange | null = null;
  private lastDuplicateSignature = '';

  private readonly normalizedItemSize = computed(() =>
    Number.isFinite(this.itemSize()) && this.itemSize() > 0 ? this.itemSize() : 1,
  );
  protected readonly viewportBlockSize = computed(() => {
    const rows = this.visibleRows();
    return (Number.isFinite(rows) ? Math.max(1, Math.floor(rows)) : 1) * this.normalizedItemSize();
  });
  private readonly offsets = computed(() => {
    if (!this.measureRows()) return null;
    const sizes = this.heights();
    const estimate = this.normalizedItemSize();
    const prefix = [0];
    this.rowTracks().forEach((track, index) => {
      prefix.push(prefix[index] + (sizes.get(track) ?? estimate));
    });
    return prefix;
  });
  protected readonly window = computed(() => {
    const offsets = this.offsets();
    const height = this.measuredHeight() ?? this.viewportBlockSize();
    if (offsets) return projectMeasuredVirtualWindow(offsets, this.scrollTop(), height, this.normalizedItemSize());
    return projectVirtualWindow({
      scrollTop: this.scrollTop(),
      viewportHeight: height,
      itemSize: this.itemSize(),
      itemCount: this.items().length,
      overscan: 2,
    });
  });
  private readonly duplicateKeys = computed(() =>
    duplicateVirtualListKeys(this.items(), this.itemKey()),
  );
  protected readonly renderedItems = computed(() => {
    const rows: RenderedItem<T, K>[] = [];
    const items = this.items();
    const getKey = this.itemKey();
    const { render } = this.window();
    for (let index = render.start; index < render.end; index++) {
      const item = items[index];
      const key = getKey(item);
      rows.push({
        item, index,
        track: this.rowTrack(item, index),
        context: { $implicit: item, item, index, key },
      });
    }
    return rows;
  });

  constructor() {
    afterNextRender(() => {
      if (this.destroyRef.destroyed) return;
      const viewport = this.viewport().nativeElement;
      const update = () => {
        if (this.destroyRef.destroyed) return;
        this.scrollTop.set(viewport.scrollTop);
        this.measuredHeight.set(viewport.clientHeight || this.viewportBlockSize());
      };
      const schedule = () => {
        if (this.pendingFrame !== null || this.destroyRef.destroyed) return;
        this.pendingFrame = requestAnimationFrame(() => {
          this.pendingFrame = null;
          update();
        });
      };
      viewport.addEventListener('scroll', schedule, { passive: true });
      this.removeScrollListener = () => viewport.removeEventListener('scroll', schedule);
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(schedule);
        this.resizeObserver.observe(viewport);
      }
      update();
      this.browserActive.set(true);
    });
    afterRenderEffect((onCleanup) => {
      if (!this.browserActive() || !this.measureRows()) return;
      const observer = this.rowObserver ??= new ResizeObserver(entries => this.recordHeights(entries));
      const rows = this.rows().map(row => row.nativeElement);
      for (const row of rows) observer.observe(row, { box: 'border-box' });
      onCleanup(() => { for (const row of rows) observer.unobserve(row); });
    });
    afterRenderEffect({ write: () => {
      this.offsets();
      if (this.pendingAnchor === null) return;
      this.viewport().nativeElement.scrollTop = this.pendingAnchor;
      this.pendingAnchor = null;
    } });
    afterRenderEffect(() => {
      const range = this.window().visible;
      const duplicateKeys = this.duplicateKeys();
      if (!this.browserActive()) return;
      if (isDevMode()) {
        const signature = duplicateKeys.size ? JSON.stringify([...duplicateKeys]) : '';
        if (signature && signature !== this.lastDuplicateSignature)
          console.warn(`NeuVirtualList duplicate itemKey: ${signature}`);
        this.lastDuplicateSignature = signature;
      }
      if (this.lastEmittedRange?.start === range.start && this.lastEmittedRange.end === range.end)
        return;
      this.lastEmittedRange = range;
      this.rangeChange.emit(range);
    });
    this.destroyRef.onDestroy(() => {
      this.removeScrollListener?.();
      this.resizeObserver?.disconnect();
      this.rowObserver?.disconnect();
      if (this.pendingFrame !== null) cancelAnimationFrame(this.pendingFrame);
      this.pendingFrame = null;
    });
  }

  private rowTrack(item: T, index: number): string {
    const key = keyToken(this.itemKey()(item));
    return this.duplicateKeys().has(key) ? `${key}@${index}` : key;
  }

  private recordHeights(entries: readonly ResizeObserverEntry[]): void {
    if (this.destroyRef.destroyed || !this.variableHeight()) return;
    const before = this.offsets();
    if (!before) return;
    const tracks = this.rowTracks();
    const currentTracks = new Set(tracks);
    const previousHeights = this.heights();
    const heights = new Map([...previousHeights].filter(([key]) => currentTracks.has(key)));
    let changed = false;
    for (const entry of entries) {
      const key = (entry.target as HTMLElement).dataset['virtualKey'];
      const height = entry.borderBoxSize?.[0]?.blockSize ?? entry.target.getBoundingClientRect().height;
      if (key === undefined || !currentTracks.has(key) || !Number.isFinite(height) || height <= 0 ||
          Math.abs((heights.get(key) ?? this.normalizedItemSize()) - height) < .25) continue;
      heights.set(key, height);
      changed = true;
    }
    if (!changed && heights.size === previousHeights.size) return;
    const viewport = this.viewport().nativeElement;
    const scrollTop = this.pendingAnchor ?? viewport.scrollTop;
    const height = this.measuredHeight() ?? this.viewportBlockSize();
    const anchor = projectMeasuredVirtualWindow(before, scrollTop, height, this.normalizedItemSize()).visible.start;
    this.heights.set(heights);
    const after = this.offsets();
    if (after && anchor < after.length - 1) {
      const intraRow = Math.max(0, scrollTop - before[anchor]);
      const extent = Math.max(0, after[anchor + 1] - after[anchor] - 1);
      const next = after[anchor] + Math.min(intraRow, extent);
      if (next !== scrollTop) {
        this.pendingAnchor = next;
        this.scrollTop.set(next);
      }
    }
  }

  /** Scrolls the applied client list; key lookup is an on-demand linear scan. */
  scrollTo(target: NeuVirtualListScrollTarget<K>): boolean {
    if (!this.browserActive() || this.destroyRef.destroyed) return false;
    const items = this.items();
    let index: number;
    if ('index' in target) index = target.index;
    else {
      const requested = keyToken(target.key);
      const getKey = this.itemKey();
      index = items.findIndex((item) => keyToken(getKey(item)) === requested);
    }
    if (!Number.isInteger(index) || index < 0 || index >= items.length) return false;
    this.pendingAnchor = null;
    const viewport = this.viewport().nativeElement;
    const offsets = this.offsets();
    const estimated = this.normalizedItemSize();
    const size = offsets ? offsets[index + 1] - offsets[index] : estimated;
    const height = viewport.clientHeight || this.viewportBlockSize();
    const top = offsets?.[index] ?? index * size;
    const align = target.align ?? 'nearest';
    let next = viewport.scrollTop;
    if (align === 'start') next = top;
    else if (align === 'center') next = top - (height - size) / 2;
    else if (align === 'end') next = top + size - height;
    else {
      // Both edges are valid anchors when the row is taller than the viewport.
      const endAligned = top + size - height;
      next = Math.max(Math.min(top, endAligned), Math.min(next, Math.max(top, endAligned)));
    }
    viewport.scrollTop = Math.max(0, Math.min(next, Math.max(0, (offsets?.[items.length] ?? items.length * size) - height)));
    this.scrollTop.set(viewport.scrollTop);
    return true;
  }
}
