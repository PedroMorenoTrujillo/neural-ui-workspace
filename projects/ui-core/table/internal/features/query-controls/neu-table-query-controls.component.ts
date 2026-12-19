import { afterNextRender, Component, DestroyRef, ElementRef, inject, Injector, input, linkedSignal, signal, type TemplateRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { CdkConnectedOverlay, CdkOverlayOrigin, type ConnectedPosition, type FlexibleConnectedPositionStrategy } from '@angular/cdk/overlay';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { NeuButtonComponent } from '@neural-ui/core/button';
import { InternalNeuIconOutletComponent, neuStructuralIconPath } from '@neural-ui/core/icon-outlet-internal';
import { neuIconEdit } from '@neural-ui/core/internal';
import { NeuInputComponent } from '@neural-ui/core/input';
import { NeuNumberInputComponent, type NeuNumberInputFormatOptions } from '@neural-ui/core/number-input';
import { NeuSelectComponent } from '@neural-ui/core/select';
import type {
  NeuFilterConstraint,
  NeuTableColumnOptions,
  NeuTableLabels,
  NeuTableMessage,
  NeuTablePaginationOptions,
  NeuTablePaginatorContext,
} from '../../../public/neu-table.types';
import { TableFilterScrollStrategy } from './neu-table-filter-scroll-strategy';
import { tableMessage } from '../../semantics/neu-table-labels';

export interface TableFilterControls {
  readonly column: string;
  readonly menu: boolean;
  readonly rule: NeuFilterConstraint<string>['rule'];
  readonly rules: readonly NeuFilterConstraint<string>['rule'][];
  readonly value: string;
  readonly needsValue: boolean;
  readonly explicit: boolean;
  readonly canClear: boolean;
  readonly setRule: (event: Event) => void;
  readonly setValue: (event: Event) => void;
  readonly apply: (event?: Event) => void;
  readonly clear: () => void;
  readonly cancel: () => void;
}

export type TableColumnAction =
  | 'filter'
  | 'left'
  | 'right'
  | 'pin'
  | 'hide';
export interface TableColumnControls {
  readonly id: string;
  readonly name: string;
  readonly options: NeuTableColumnOptions;
  readonly filter: boolean;
  readonly open: boolean;
  readonly filtered: boolean;
  readonly action: (action: TableColumnAction, event: Event) => void;
  readonly resize?: {
    readonly preview: (width: number) => void;
    readonly finish: (commit: boolean) => void;
    readonly apply: (width: number) => void;
  };
  readonly menu?: {
    readonly filter: TableFilterControls;
    readonly template: TemplateRef<unknown> | null;
    readonly context: object;
  };
}

export interface TableSearchControls {
  readonly appliedValue: string;
  readonly immediate: boolean;
  readonly propose: (value: string) => void;
}

export interface TableQueryControls {
  readonly pagination?: NeuTablePaginatorContext;
  readonly options?: NeuTablePaginationOptions;
  readonly report?: string;
  readonly filter?: TableFilterControls;
  readonly column?: TableColumnControls;
  readonly search?: TableSearchControls;
  readonly messages?: NeuTableLabels['messages'];
  readonly toggle?: {
    readonly expanded: boolean;
    readonly label: string;
    readonly controls?: string | null;
    readonly template?: TemplateRef<unknown> | null;
    readonly context?: object;
    readonly content?: string;
    readonly activate: (event: Event) => void;
  };
  readonly edit?: {
    readonly active: boolean;
    readonly disabled: boolean;
    readonly pending: boolean;
    readonly label: string;
    readonly begin: (event: Event) => void;
    readonly commit: () => void;
    readonly cancel: () => void;
  };
}

/** Optional query UI. Kept out of the basic Table's initial dependency closure. */
@Component({
  selector: 'neu-table-query-controls',
  imports: [NeuButtonComponent, InternalNeuIconOutletComponent, NeuInputComponent, NeuNumberInputComponent, NeuSelectComponent, CdkConnectedOverlay, CdkOverlayOrigin, CdkTrapFocus, NgTemplateOutlet],
  host: { '[class.pagination]': '!!controls().pagination' },
  template: `
    @let config = controls();
    @if (config.toggle; as state) {
      <button neu-button variant="ghost" tone="neutral" size="sm" type="button"
        class="neu-table2__disclosure" data-neu-selection-stop
        [ariaLabel]="state.label" [attr.aria-expanded]="state.expanded"
        [attr.aria-controls]="state.controls" (click)="state.activate($event)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
          [class.expanded]="state.expanded"><path d="m9 5 7 7-7 7" /></svg>
        @if (state.template; as template) {
          <ng-container [ngTemplateOutlet]="template" [ngTemplateOutletContext]="state.context" />
        } @else if (state.content) { {{ state.content }} }
      </button>
    }
    @if (config.search; as state) {
      <form class="neu-table2__search" role="search" (submit)="finishSearch(state, $event, searchInput, 'commit')">
        <neu-input #searchInput type="search" [label]="text('searchTable')" [floatingLabel]="true" size="sm"
          [value]="searchDraft() ?? state.appliedValue"
          (focusin)="searchDraft.set(state.appliedValue)"
          (valueChange)="searchValue(state, searchInput, $event)"
          (keydown.escape)="finishSearch(state, $event, searchInput, 'cancel')" />
        @if (!state.immediate) { <button neu-button size="sm" type="submit">{{ text('search') }}</button> }
        <button neu-button size="sm" variant="outline" type="button" [ariaLabel]="text('clearSearch')" (click)="finishSearch(state, $event, searchInput, 'clear')">
          {{ text('clear') }}
        </button>
      </form>
    }
    @if (config.column; as state) {
      <span class="neu-table2__column-actions" cdkOverlayOrigin #filterOrigin="cdkOverlayOrigin" data-neu-selection-stop>
        @if (state.filter) {
          <button
            neu-button variant="ghost" size="sm" class="neu-table2__filter-trigger"
            [tone]="state.filtered ? 'brand' : 'neutral'"
            type="button"
            aria-haspopup="dialog"
            [attr.aria-expanded]="state.open"
            [attr.aria-pressed]="state.filtered"
            [ariaLabel]="text('filterColumn', state.name)"
            (click)="state.action('filter', $event)"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16l-6 7v6l-4 2v-8Z" /></svg>
          </button>
        }
        @if (state.options.reorderable) {
          <button
            type="button"
            [attr.data-layout-focus]="'move:' + state.id + ':-1'"
            [attr.aria-label]="text('moveLeft', state.name)"
            (click)="state.action('left', $event)"
          >
            ←
          </button>
          <button
            type="button"
            [attr.data-layout-focus]="'move:' + state.id + ':1'"
            [attr.aria-label]="text('moveRight', state.name)"
            (click)="state.action('right', $event)"
          >
            →
          </button>
        }
        @if (state.options.pinnable) {
          <button
            type="button"
            [attr.aria-label]="text('pinColumn', state.name)"
            (click)="state.action('pin', $event)"
          >
            {{ text('pin') }}
          </button>
        }
        @if (state.options.hideable) {
          <button
            type="button"
            [attr.aria-label]="text('hideColumn', state.name)"
            (click)="state.action('hide', $event)"
          >
            {{ text('hide') }}
          </button>
        }
      </span>
      <ng-template cdkConnectedOverlay [cdkConnectedOverlayOrigin]="filterOrigin"
        [cdkConnectedOverlayOpen]="state.open" [cdkConnectedOverlayHasBackdrop]="true"
        cdkConnectedOverlayBackdropClass="cdk-overlay-transparent-backdrop"
        [cdkConnectedOverlayPush]="false" [cdkConnectedOverlayFlexibleDimensions]="false" [cdkConnectedOverlayViewportMargin]="8"
        [cdkConnectedOverlayScrollStrategy]="filterScrollStrategy"
        (attach)="focusFilterMenu(filterOverlay, filterOrigin)" (detach)="detachFilterMenu(); state.menu?.filter?.cancel()"
        #filterOverlay="cdkConnectedOverlay"
        (backdropClick)="state.menu?.filter?.cancel()"
        (overlayKeydown)="$event.key === 'Escape' && state.menu?.filter?.cancel()">
        @if (state.menu; as menu) {
          <form class="neu-table2__filter-menu" role="dialog" tabindex="-1" cdkTrapFocus
            [attr.aria-label]="text('filterColumn', state.name)" [attr.data-filter-editor]="state.id"
            (submit)="menu.template ? $event.preventDefault() : menu.filter.apply($event)">
            @if (menu.template; as template) {
              <ng-container [ngTemplateOutlet]="template" [ngTemplateOutletContext]="menu.context" />
            } @else {
              <neu-table-query-controls [controls]="{ filter: menu.filter, messages: config.messages }" />
            }
          </form>
        }
      </ng-template>
      @if (state.resize; as resize) {
        <button
          type="button"
          class="neu-table2__resize-handle"
          [attr.aria-label]="text('resizeColumn', state.name)"
          (pointerdown)="startResize(resize, $event)"
          (pointermove)="moveResize($event)"
          (pointerup)="endResize(true)"
          (pointercancel)="endResize(false)"
          (keydown.arrowleft)="resizeWithKey(resize, -1, $event)"
          (keydown.arrowright)="resizeWithKey(resize, 1, $event)"
          (keydown.escape)="endResize(false)"
        >
          <span aria-hidden="true">↔</span>
        </button>
      }
    }
    @if (config.pagination; as state) {
      <button
        neu-button variant="ghost" size="sm" class="neu-table2__page-control"
        type="button"
        [ariaLabel]="text('firstPage')"
        [disabled]="!state.canFirst"
        (click)="state.changePage(0)"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 5v14m10-14-7 7 7 7" /></svg>
      </button>
      <button
        neu-button variant="ghost" size="sm" class="neu-table2__page-control"
        type="button"
        [ariaLabel]="text('previousPage')"
        [disabled]="!state.canPrevious"
        (click)="state.changePage(state.page - 1)"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
      </button>
      <span class="neu-table2__visually-hidden"
        >{{ text('page') }} {{ state.humanPage }}
        @if (state.pageCount !== null) {
          {{ text('of') }} {{ state.pageCount || 1 }}
        }
      </span>
      @for (entry of pageButtons(); track entry.key) {
        <button neu-button variant="ghost" size="sm" type="button" class="neu-table2__page-number"
          [ariaLabel]="text('page') + ' ' + (entry.page + 1)"
          [attr.aria-current]="entry.page === state.page ? 'page' : null"
          (click)="state.changePage(entry.page)">{{ entry.page + 1 }}</button>
      }
      <button
        neu-button variant="ghost" size="sm" class="neu-table2__page-control"
        type="button"
        [ariaLabel]="text('nextPage')"
        [disabled]="!state.canNext"
        (click)="state.changePage(state.page + 1)"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
      </button>
      <button
        neu-button variant="ghost" size="sm" class="neu-table2__page-control"
        type="button"
        [ariaLabel]="text('lastPage')"
        [disabled]="!state.canLast"
        (click)="state.changePage((state.pageCount ?? 1) - 1)"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 5v14M7 5l7 7-7 7" /></svg>
      </button>
      @if (config.options?.showPageJump) {
        <neu-number-input class="neu-table2__page-jump" size="sm" [label]="text('goToPage')" [floatingLabel]="true"
          [min]="1" [formatOptions]="pageJumpFormat" [value]="state.humanPage" (change)="jump($event)" />
      }
      @if (state.pageSizeOptions.length) {
        <neu-select #pageSizeControl class="neu-table2__page-size" size="sm" mode="single"
          [floatingLabel]="false" [ariaLabel]="text('rowsPerPage')"
          [options]="sizes(state)" [optionDisabled]="disabledSize(state)" [value]="state.pageSize"
          (valueChange)="changeSize(state, $event, pageSizeControl)" />
      }
      @if (config.report) {
        <span class="neu-table2__pagination-report">{{ config.report }}</span>
      }
    }
    @if (config.filter; as state) {
      <neu-select #ruleControl size="sm" mode="single" [label]="state.menu ? text('rule') : text('filterRule', state.column)"
        [floatingLabel]="true" [ariaLabel]="text('filterRule', state.column)"
        [options]="state.rules" [optionLabel]="ruleLabel" [value]="state.rule"
        (valueChange)="changeRule(state, $event, ruleControl)" />
      @if (state.needsValue) {
        <neu-input [label]="text('filterValue', state.column)" [floatingLabel]="true" size="sm"
          [value]="state.value" (valueChange)="filterValue(state, $event)"
          (keydown.enter)="state.apply($event)" />
      }
      @if (state.menu) {
        <div class="neu-table2__filter-actions">
          <button neu-button size="sm" type="submit" [ariaLabel]="text('applyColumnFilter', state.column)">{{ text('apply') }}</button>
          <button neu-button size="sm" variant="outline" type="button" [ariaLabel]="text('clearColumnFilter', state.column)" (click)="state.clear()">
            {{ text('clear') }}
          </button>
          <button neu-button size="sm" variant="ghost" type="button" [ariaLabel]="text('cancelFilter')" (click)="state.cancel()">{{ text('cancel') }}</button>
        </div>
      } @else {
        @if (state.explicit) {
          <button neu-button size="sm" type="button" (click)="state.apply()">{{ text('apply') }}</button>
        }
        @if (state.canClear) {
          <button
            neu-button variant="outline" size="sm"
            type="button"
            [ariaLabel]="text('clearColumnFilter', state.column)"
            (click)="state.clear()"
          >
            {{ text('clear') }}
          </button>
        }
      }
    }
    @if (config.edit; as state) {
      <span class="neu-table2__edit-actions" data-neu-selection-stop>
        @if (state.active) {
          <button neu-button size="sm" type="button" [disabled]="state.pending" (click)="state.commit()">{{ text('save') }}</button>
          <button neu-button size="sm" variant="outline" type="button" (click)="state.cancel()">{{ text('cancel') }}</button>
        } @else {
          <button neu-button size="sm" variant="ghost" type="button" [disabled]="state.disabled" [ariaLabel]="state.label" (click)="state.begin($event)">
            <neu-icon-outlet [icon]="editIcon" [fallbackPath]="editPath" [strokeWidth]="1.75" size="1rem" aria-hidden="true" />
            {{ text('edit', '') }}
          </button>
        }
      </span>
    }
  `,
  styles: `
    :host {
      display: contents;
    }
    .neu-table2__search {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--neu-table-space-xs, 0.25rem);
      padding-block-start: .5rem;
      inline-size: min(28rem, 100%);
    }
    .neu-table2__search neu-input { inline-size: min(20rem, 100%); }
    .neu-table2__filter-trigger[aria-pressed="true"] { background:var(--neu-primary-soft); }
    .neu-table2__page-size { inline-size: 4.75rem; margin-inline-start:.5rem; }
    svg { inline-size: 1rem; block-size: 1rem; flex: 0 0 auto; }
    .neu-table2__edit-actions { display: inline-flex; align-items:center; gap:.5rem; }
    .neu-table2__edit-actions button, .neu-table2__search button { block-size:2.25rem; padding-block:0; }
    .neu-table2__disclosure { border:0; min-block-size:2.25rem; padding:.375rem; gap:.75rem; font-weight:600; }
    .neu-table2__disclosure svg.expanded { transform:rotate(90deg); }
    .neu-table2__page-control, .neu-table2__page-number { min-inline-size:2.25rem; min-block-size:2.25rem; }
    .neu-table2__page-number[aria-current] { background: var(--neu-primary-soft); color: var(--neu-primary); font-weight:600; }
    .neu-table2__pagination-report { color:var(--neu-text-muted); margin-inline-start:.75rem; }
    .neu-table2__column-actions {
      display: inline-flex;
      align-items: center;
      gap: var(--neu-table-space-xs, 0.25rem);
    }
    .neu-table2__column-actions button:not([neu-button]),
    .neu-table2__resize-handle {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-inline-size: 2rem;
      min-block-size: 2rem;
      padding: 0.25rem 0.375rem;
      border: 1px solid var(--neu-border, currentColor);
      border-radius: var(--neu-radius-sm, 0.25rem);
      color: var(--neu-text, CanvasText);
      background: var(--neu-surface, Canvas);
      font-weight: 400;
    }
    .neu-table2__column-actions button:not([neu-button]):hover,
    .neu-table2__resize-handle:hover {
      background: var(--neu-surface-2, Canvas);
      border-color: var(--neu-border-hover, currentColor);
    }
    .neu-table2__resize-handle {
      inline-size: 2rem;
      padding: 0;
      cursor: col-resize;
      touch-action: none;
    }
    label {
      display: grid;
      gap: var(--neu-table-space-xs, 0.25rem);
    }
    select, input:not(.neu-input__control) {
      min-block-size:2.25rem; padding:.375rem .625rem;
      border:1px solid var(--neu-border); border-radius:var(--neu-radius-sm, .25rem);
      background:var(--neu-surface); color:var(--neu-text);
    }
    neu-select, neu-input { min-inline-size:0; }
    :host:not(.pagination) > neu-select, :host:not(.pagination) > neu-input { padding-block-start:.5rem; }
    :host(.pagination) label {
      display: flex;
      align-items: center;
    }
    :host(.pagination) input {
      inline-size: 4.5rem;
    }
    button:not([neu-button]),
    input,
    select {
      font: inherit;
      color: inherit;
      min-inline-size: 0;
      max-inline-size: 100%;
    }
    button {
      cursor: pointer;
    }
    button:disabled {
      cursor: default;
    }
    .neu-table2__filter-actions {
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      gap: var(--neu-table-space-xs, 0.25rem);
    }
    .neu-table2__filter-actions button {
      block-size: 2.25rem;
      min-block-size: 2.25rem;
      padding-block: 0;
      padding-inline: .625rem;
      white-space: nowrap;
    }
    .neu-table2__filter-menu {
      display:grid; gap:.75rem; box-sizing:border-box; inline-size:min(18rem, calc(100vw - 1rem));
      min-inline-size:0;
      max-block-size:calc(100dvh - 1rem); overflow:auto;
      padding:1rem; border:1px solid var(--neu-border); border-radius:var(--neu-radius-sm, .25rem);
      background:var(--neu-surface); color:var(--neu-text);
      box-shadow:0 .25rem 1rem color-mix(in srgb, currentColor 12%, transparent);
      font:400 1rem/1.5 var(--neu-font-sans, inherit);
    }
    .neu-table2__visually-hidden {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    :is(button, input, select):focus-visible {
      outline: 2px solid var(--neu-focus-color, Highlight);
      outline-offset: 2px;
    }
  `,
})
export class NeuTableQueryControlsComponent {
  protected readonly editIcon = neuIconEdit;
  protected readonly editPath = neuStructuralIconPath(neuIconEdit);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private resizeGesture: {
    readonly controls: NonNullable<TableColumnControls['resize']>;
    readonly startX: number;
    readonly width: number;
    readonly direction: 1 | -1;
  } | null = null;
  protected startResize(controls: NonNullable<TableColumnControls['resize']>, event: PointerEvent): void {
    const target = event.currentTarget as HTMLElement | null;
    const width = target?.closest('th')?.getBoundingClientRect().width;
    if (target === null || width === undefined) return;
    // Prevent native column dragging from cancelling the resize pointer.
    event.preventDefault();
    target.focus({ preventScroll: true });
    target.setPointerCapture?.(event.pointerId);
    this.resizeGesture = { controls, startX: event.clientX, width, direction: this.resizeDirection(target) };
  }
  protected moveResize(event: PointerEvent): void {
    const gesture = this.resizeGesture;
    if (gesture) {
      gesture.controls.preview(gesture.width + (event.clientX - gesture.startX) * gesture.direction);
    }
  }
  protected endResize(commit: boolean): void {
    const gesture = this.resizeGesture;
    this.resizeGesture = null;
    gesture?.controls.finish(commit);
  }
  protected resizeWithKey(controls: NonNullable<TableColumnControls['resize']>, step: -1 | 1, event: Event): void {
    event.preventDefault();
    const target = event.currentTarget as HTMLElement | null;
    const width = target?.closest('th')?.getBoundingClientRect().width;
    if (target !== null && width !== undefined) controls.apply(width + step * this.resizeDirection(target) * 10);
  }
  private resizeDirection(target: HTMLElement): 1 | -1 {
    return target.closest('[dir="rtl"]') === null ? 1 : -1;
  }
  protected readonly searchDraft = signal<string | null>(null);
  protected readonly searchValue = (state: TableSearchControls, control: NeuInputComponent, value: string) => {
    if (this.restoringControl) return;
    if (!state.immediate) {
      this.searchDraft.set(value);
      return;
    }
    this.searchDraft.set(null);
    state.propose(value);
    afterNextRender(() => {
      const current = this.controls().search;
      if (current?.immediate && this.searchDraft() === null && control.value() !== current.appliedValue) {
        this.restoreSearch(control, current.appliedValue);
      }
    }, { injector: this.injector });
  };
  protected readonly finishSearch = (state: TableSearchControls, event: Event, control: NeuInputComponent,
    action: 'commit' | 'cancel' | 'clear') => {
    event.preventDefault();
    const value = this.searchDraft() ?? state.appliedValue;
    this.searchDraft.set(null);
    if (action !== 'cancel') state.propose(action === 'clear' ? '' : value);
    this.restoreSearch(control, state.appliedValue);
    if (action === 'cancel') return;
    // The host may accept or reject a controlled query. Read the applied value after rendering.
    afterNextRender(() => {
      const current = this.controls().search;
      if (current && this.searchDraft() === null) this.restoreSearch(control, current.appliedValue);
    }, { injector: this.injector });
  };
  private restoreSearch(control: NeuInputComponent, value: string): void {
    this.restoreControl(() => control.value.set(value));
    // A draft can be cancelled before Angular renders the intervening model value.
    // Restore the native field too, so its text always reflects the applied query.
    const input = this.element.querySelector<HTMLInputElement>('.neu-table2__search input');
    if (input) input.value = value;
  }
  protected readonly filterValue = (state: TableFilterControls, value: string) => {
    const input = this.element.querySelector<HTMLInputElement>('neu-input input');
    if (input) { input.value = value; state.setValue({ currentTarget: input } as unknown as Event); }
  };
  protected readonly ruleLabel = (rule: NeuFilterConstraint<string>['rule']) => this.text(rule);
  protected readonly sizes = (state: NeuTablePaginatorContext) => state.pageSizeOptions.includes(state.pageSize)
    ? state.pageSizeOptions : [state.pageSize, ...state.pageSizeOptions];
  protected readonly disabledSize = (state: NeuTablePaginatorContext) => (size: number) => !state.pageSizeOptions.includes(size);
  private restoringControl = false;
  private restoreControl(restore: () => void): void {
    this.restoringControl = true;
    try { restore(); } finally { this.restoringControl = false; }
  }
  protected readonly changeRule = (state: TableFilterControls, rule: NeuFilterConstraint<string>['rule'] | null,
    control: NeuSelectComponent<NeuFilterConstraint<string>['rule'], NeuFilterConstraint<string>['rule']>) => {
    if (this.restoringControl) return;
    if (rule !== null) state.setRule({ currentTarget: { value: rule } } as unknown as Event);
    this.restoreControl(() => control.value.set(state.rule));
  };
  protected readonly changeSize = (state: NeuTablePaginatorContext, size: number | null,
    control: NeuSelectComponent<number, number>) => {
    if (this.restoringControl) return;
    if (size !== null) state.changePageSize(size);
    this.restoreControl(() => control.value.set(state.pageSize));
  };
  protected readonly filterScrollStrategy = new TableFilterScrollStrategy();
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private filterResizeObserver: ResizeObserver | null = null;
  protected readonly detachFilterMenu = (): void => {
    this.filterResizeObserver?.disconnect();
    this.filterResizeObserver = null;
  };
  constructor() {
    this.destroyRef.onDestroy(() => {
      this.detachFilterMenu();
      this.endResize(false);
    });
  }
  protected readonly focusFilterMenu = (overlay: CdkConnectedOverlay, origin: CdkOverlayOrigin): void => {
    afterNextRender(() => {
      const panel = overlay.overlayRef?.overlayElement;
      const form = panel?.querySelector<HTMLElement>('[role="dialog"]');
      if (!form?.isConnected) return;
      const view = form.ownerDocument.defaultView;
      const refresh = () => {
        if (!overlay.overlayRef.hasAttached()) return;
        const viewport = view?.visualViewport;
        const width = Math.max(0, (viewport?.width ?? view?.innerWidth ?? 0) - 16);
        const height = Math.max(0, (viewport?.height ?? view?.innerHeight ?? 0) - 16);
        form.style.maxInlineSize = `${width}px`;
        form.style.maxBlockSize = `${height}px`;
        overlay.overlayRef.updateSize({ maxWidth: width, maxHeight: height });
        const anchor = origin.elementRef.nativeElement.getBoundingClientRect();
        const panelRect = form.getBoundingClientRect();
        const panelWidth = panelRect.width;
        const viewportTop = viewport?.offsetTop ?? 0;
        const viewportLeft = viewport?.offsetLeft ?? 0;
        const left = Math.max(viewportLeft + 8, Math.min(anchor.left, viewportLeft + width - panelWidth + 8));
        const rtl = overlay.overlayRef.getDirection() === 'rtl';
        const positions: ConnectedPosition[] = [
          { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top' },
          { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom' },
          { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top' },
          { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom' },
        ].map(position => {
          const originTop = position.originY === 'bottom' ? anchor.bottom : anchor.top;
          const preferredTop = position.originY === 'bottom' ? anchor.bottom : anchor.top - panelRect.height;
          const top = Math.max(viewportTop + 8, Math.min(preferredTop, viewportTop + height - panelRect.height + 8));
          // Resolve both axes from the pane's physical top/left. CDK popover
          // wrappers can be wider than the visual viewport on mobile; using a
          // right/bottom inset would reference that larger containing block.
          return { ...position, overlayX: rtl ? 'end' : 'start', overlayY: 'top',
            offsetX: left - ((position.originX === 'end') !== rtl ? anchor.right : anchor.left),
            offsetY: top - originTop };
        }) as ConnectedPosition[];
        const strategy = overlay.overlayRef.getConfig().positionStrategy as FlexibleConnectedPositionStrategy;
        strategy.withPositions(positions);
        overlay.overlayRef.updatePosition();
      };
      refresh();
      this.detachFilterMenu();
      if (typeof ResizeObserver !== 'undefined') {
        this.filterResizeObserver = new ResizeObserver(refresh);
        this.filterResizeObserver.observe(form);
      }

      // One focus owner for both built-in and projected editors. Avoid opening
      // a mobile keyboard until the user explicitly chooses a text field.
      panel?.querySelector<HTMLElement>('[role="dialog"]')?.focus({ preventScroll: true });
    }, { injector: this.injector });
  };
  readonly controls = input<TableQueryControls>({});
  protected readonly pageButtons = linkedSignal<
    NeuTablePaginatorContext | undefined,
    readonly { page: number; key: symbol }[]
  >({
    source: () => this.controls().pagination,
    computation: (state, previous) => {
      if (!state) return [];
      const count = state.pageCount === null ? 1 : Math.max(1, state.pageCount);
      const start = state.pageCount === null
        ? state.page
        : Math.max(0, Math.min(state.page - 2, count - 5));
      const length = Math.min(5, count);
      const oldButtons = previous?.value ?? [];
      return Array.from({ length }, (_, offset) => {
        const page = start + offset;
        // Reuse the lone control while remote metadata is stale, and match page numbers in a window.
        const old = length === 1 && oldButtons.length === 1
          ? oldButtons[0]
          : oldButtons.find((button) => button.page === page);
        return { page, key: old?.key ?? Symbol() };
      });
    },
  });
  protected readonly text = (key: NeuTableMessage, column = '') =>
    tableMessage(this.controls().messages, key, { column });
  protected readonly pageJumpFormat: NeuNumberInputFormatOptions = {
    locale: 'en-US',
    maximumFractionDigits: 0,
    useGrouping: false,
  };
  protected readonly jump = (event: Event) => {
    if (!(event.target instanceof HTMLInputElement)) return;
    const page = Number(event.target.value);
    if (Number.isSafeInteger(page) && page >= 1) this.controls().pagination?.changePage(page - 1);
  };
  protected readonly size = (event: Event) =>
    this.controls().pagination?.changePageSize(
      Number((event.currentTarget as HTMLSelectElement).value),
    );
}
