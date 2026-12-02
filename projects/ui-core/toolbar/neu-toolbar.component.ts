import {
  afterRenderEffect,
  Component,
  ElementRef,
  ViewEncapsulation,
  computed,
  input,
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import type { NeuDensity } from '@neural-ui/core';
import { NeuButtonComponent, type NeuButtonVariant } from '@neural-ui/core/button';
import { NeuMenuButtonComponent, type NeuMenuItem } from '@neural-ui/core/menu';

export type NeuToolbarSize = 'sm' | 'md' | 'lg';
export type NeuToolbarTone = 'neutral' | 'brand' | 'success' | 'info' | 'warning' | 'danger';
export type NeuToolbarVariant = 'solid' | 'soft' | 'ghost';
export type NeuToolbarWrap = 'nowrap' | 'wrap';

export interface NeuToolbarAction {
  /** Unique, stable key within the toolbar. */
  readonly id: string;
  readonly label: string;
  /** Higher values are kept visible first. Equal values follow the input order. */
  readonly priority?: number;
  readonly disabled?: boolean;
  readonly variant?: NeuButtonVariant;
}

interface ToolbarFocus {
  readonly from: Element | null;
  readonly to: HTMLButtonElement;
  readonly closingTrigger?: HTMLButtonElement;
}

/**
 * NeuralUI Toolbar Component
 *
 * Barra horizontal con tres zonas de contenido: start (izquierda), center (centro) y end (derecha).
 *
 * Uso:
 *   <neu-toolbar>
 *     <span neu-toolbar-start>Logo</span>
 *     <span neu-toolbar-center>Título</span>
 *     <span neu-toolbar-end><neu-button>Acción</neu-button></span>
 *   </neu-toolbar>
 */
@Component({
  selector: 'neu-toolbar',
  imports: [NeuButtonComponent, NeuMenuButtonComponent],
  encapsulation: ViewEncapsulation.None,
  host: { '[class]': 'hostClasses()' },
  template: `
    <div class="neu-toolbar__section neu-toolbar__section--start">
      <ng-content select="[neu-toolbar-start]" />
    </div>
    <div class="neu-toolbar__section neu-toolbar__section--center">
      <ng-content select="[neu-toolbar-center]" />
    </div>
    <div class="neu-toolbar__section neu-toolbar__section--end">
      <ng-content select="[neu-toolbar-end]" />
    </div>
    @if (actions().length) {
      <div #actionGroup class="neu-toolbar__actions">
        @for (action of actions(); track action.id) {
          <div class="neu-toolbar__action-slot"
            [class.neu-toolbar__action-slot--measuring]="!isVisible(action.id)">
            <button
              #actionButton
              neu-button
              class="neu-toolbar__action"
              [attr.inert]="isVisible(action.id) ? null : ''"
              [attr.aria-hidden]="isVisible(action.id) ? null : 'true'"
              [attr.data-neu-toolbar-action]="action.id"
              [size]="size()"
              [tone]="tone()"
              [variant]="action.variant ?? 'ghost'"
              [disabled]="action.disabled ?? false"
              (neuClick)="selectInlineAction(action)"
            >{{ action.label }}</button>
          </div>
        }
        <div class="neu-toolbar__action-slot"
          [class.neu-toolbar__action-slot--measuring]="!overflowItems().length">
          <div
            #moreContainer
            class="neu-toolbar__more"
            [attr.inert]="overflowItems().length ? null : ''"
            [attr.aria-hidden]="overflowItems().length ? null : 'true'"
          >
            <neu-menu-button
              [label]="moreActionsLabel()"
              [items]="overflowItems()"
              (itemClick)="selectOverflowAction($event)"
            />
          </div>
        </div>
      </div>
    }
    <div class="neu-toolbar__section neu-toolbar__section--secondary">
      <ng-content select="[neu-toolbar-secondary]" />
    </div>
    <ng-content />
  `,
  styleUrl: './neu-toolbar.component.scss',
})
export class NeuToolbarComponent {
  /** Tamaño de la toolbar / Toolbar size */
  readonly size = input<NeuToolbarSize>('md');

  /** Añade sombra en la parte inferior / Adds shadow at the bottom */
  readonly shadow = input<boolean>(false);

  /** Añade separador inferior / Adds bottom separator */
  readonly bordered = input<boolean>(false);

  /** Compactación espacial / Spatial compactness */
  readonly density = input<NeuDensity>('normal');

  /** Permite que los grupos pasen a varias líneas en responsive / Allows groups to wrap on narrow surfaces */
  readonly wrap = input<NeuToolbarWrap>('nowrap');

  /** Intención semántica / Semantic intent */
  readonly tone = input<NeuToolbarTone>('neutral');

  /** Tratamiento visual / Visual treatment */
  readonly variant = input<NeuToolbarVariant>('soft');

  /** Managed actions that may move into the overflow menu. Projected content keeps its original slot. */
  readonly actions = input<readonly NeuToolbarAction[]>([]);

  /** Accessible and visible label for the overflow menu trigger. */
  readonly moreActionsLabel = input('More actions');

  readonly actionSelected = output<NeuToolbarAction>();

  private readonly visibleIds = signal<ReadonlySet<string> | null>(null);
  private readonly pendingFocus = signal<ToolbarFocus | null>(null);
  /* v8 ignore start -- Angular signal query factories; covered through the rendered toolbar. */
  private readonly actionGroup = viewChild<ElementRef<HTMLElement>>('actionGroup');
  private readonly actionButtons = viewChildren('actionButton', { read: ElementRef<HTMLButtonElement> });
  private readonly moreContainer = viewChild<ElementRef<HTMLElement>>('moreContainer');
  private readonly moreMenu = viewChild(NeuMenuButtonComponent);
  /* v8 ignore stop */

  protected readonly overflowItems = computed<NeuMenuItem[]>(() =>
    this.actions()
      .filter((action) => !this.isVisible(action.id))
      .map((action) => ({ key: action.id, label: action.label, disabled: action.disabled ?? false })),
  );

  readonly hostClasses = computed(() => ({
    'neu-toolbar': true,
    [`neu-toolbar--${this.size()}`]: true,
    [`neu-toolbar--${this.tone()}`]: true,
    [`neu-toolbar--${this.variant()}`]: true,
    [`neu-toolbar--density-${this.density()}`]: true,
    [`neu-toolbar--${this.wrap()}`]: true,
    'neu-toolbar--shadow': this.shadow(),
    'neu-toolbar--bordered': this.bordered(),
  }));

  constructor() {
    afterRenderEffect({
      read: (onCleanup) => {
        const actions = this.actions();
        const buttons = this.actionButtons().map((button) => button.nativeElement);
        const group = this.actionGroup()?.nativeElement;
        const more = this.moreContainer()?.nativeElement;
        if (!group || !more || actions.length !== buttons.length) return;

        const measure = () => this.measureActions(actions, buttons, group, more);
        untracked(measure);
        const Observer = group.ownerDocument.defaultView?.ResizeObserver;
        if (!Observer) return;
        const observer = new Observer(measure);
        for (const element of [group, more, ...buttons]) {
          observer.observe(element, { box: 'border-box' });
        }
        onCleanup(() => observer.disconnect());
      },
    });

    afterRenderEffect({
      write: () => {
        const transfer = this.pendingFocus();
        if (!transfer) return;
        this.pendingFocus.set(null);
        const focus = () => {
          const doc = transfer.to.ownerDocument;
          if (doc.activeElement === transfer.from || doc.activeElement === doc.body ||
            doc.activeElement === transfer.closingTrigger) {
            transfer.to.focus({ preventScroll: true });
          }
        };
        // The menu restores its trigger in a microtask when it closes.
        if (transfer.closingTrigger) queueMicrotask(focus);
        else focus();
      },
    });
  }

  protected isVisible(id: string): boolean {
    return this.visibleIds()?.has(id) ?? true;
  }

  protected selectInlineAction(action: NeuToolbarAction): void {
    if (this.isVisible(action.id)) this.actionSelected.emit(action);
  }

  protected selectOverflowAction(item: NeuMenuItem): void {
    const action = this.actions().find((candidate) => candidate.id === item.key);
    if (action && !action.disabled) this.actionSelected.emit(action);
  }

  private measureActions(
    actions: readonly NeuToolbarAction[],
    buttons: readonly HTMLButtonElement[],
    group: HTMLElement,
    more: HTMLElement,
  ): void {
    const available = group.clientWidth;
    const widths = buttons.map((button) => button.offsetWidth);
    if (!widths.some(Boolean)) return; // Hidden containers will be measured when they are shown.

    const gap = Number.parseFloat(group.ownerDocument.defaultView?.getComputedStyle(group).columnGap ?? '') || 0;
    const required = widths.reduce((total, width) => total + width, gap * (actions.length - 1));
    const ids = required <= available
      ? new Set(actions.map((action) => action.id))
      : this.actionsThatFit(actions, widths, available - more.offsetWidth, gap);
    const previous = this.visibleIds();
    if (previous?.size === ids.size && [...ids].every((id) => previous.has(id))) return;
    this.moveFocus(actions, buttons, more, ids);
    this.visibleIds.set(ids);
  }

  private actionsThatFit(
    actions: readonly NeuToolbarAction[],
    widths: readonly number[],
    available: number,
    gap: number,
  ): Set<string> {
    const ranked = actions.map((action, index) => ({ action, width: widths[index] ?? 0 }));
    ranked.sort((a, b) => (b.action.priority ?? 0) - (a.action.priority ?? 0));
    const visible = new Set<string>();
    for (const { action, width } of ranked) {
      const required = width + gap;
      if (required > available) break;
      available -= required;
      visible.add(action.id);
    }
    return visible;
  }

  private moveFocus(
    actions: readonly NeuToolbarAction[],
    buttons: readonly HTMLButtonElement[],
    more: HTMLElement,
    visible: ReadonlySet<string>,
  ): void {
    const doc = more.ownerDocument;
    const from = doc.activeElement;
    const trigger = more.querySelector('button');
    if (!trigger) return;

    const focusedButton = buttons.findIndex((button) => button === from);
    const focusedAction = actions[focusedButton];
    if (focusedAction && !visible.has(focusedAction.id)) {
      this.pendingFocus.set({ from, to: trigger });
      return;
    }

    const panelId = trigger.getAttribute('aria-controls');
    const panel = panelId ? doc.getElementById(panelId) : null;
    const focusedItem = panel?.contains(from) ? from?.closest<HTMLElement>('[data-neu-menu-index]') : null;
    const itemIndex = focusedItem?.dataset['neuMenuIndex'];
    const item = itemIndex === undefined ? undefined : this.overflowItems()[Number(itemIndex)];
    const reappeared = item ? actions.findIndex((action) => action.id === item.key && visible.has(action.id)) : -1;
    const next = reappeared >= 0
      ? buttons[reappeared]
      : buttons.find((button, index) => visible.has(actions[index]!.id) && !button.disabled);
    const allVisible = visible.size === actions.length;
    const menu = this.moreMenu();
    const closing = menu?.open() && (allVisible || reappeared >= 0);
    if (closing) menu?.close();
    if (next && (reappeared >= 0 || (allVisible && (from === trigger || focusedItem)))) {
      this.pendingFocus.set({ from, to: next, closingTrigger: closing ? trigger : undefined });
    }
  }
}
