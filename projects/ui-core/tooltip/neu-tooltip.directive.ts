import {
  ComponentRef,
  Directive,
  ElementRef,
  HostListener,
  Injector,
  OnDestroy,
  OnInit,
  inject,
  input,
  signal,
  effect,
  TemplateRef,
  Renderer2,
} from '@angular/core';
import { addAriaReferencedId, removeAriaReferencedId } from '@angular/cdk/a11y';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { ConnectedPosition } from '@angular/cdk/overlay';
import { NeuTooltipOverlayComponent, type NeuTooltipTemplateContext } from './neu-tooltip.component';
import { NeuIdGenerator } from '@neural-ui/core/internal';

export type NeuTooltipPosition = 'top' | 'bottom' | 'left' | 'right';

/**
 * NeuralUI Tooltip Directive
 *
 * Muestra un globo informativo al hacer hover/focus sobre el elemento host.
 * Usa CDK Overlay para posicionamiento robusto.
 *
 * Uso:
 *   <button [neuTooltip]="'Guardar cambios'">Guardar</button>
 *   <button [neuTooltip]="'Eliminar'" neuTooltipPosition="bottom">Eliminar</button>
 */
@Directive({
  selector: '[neuTooltip]',
})
export class NeuTooltipDirective implements OnDestroy, OnInit {
  readonly neuTooltip = input.required<string | TemplateRef<NeuTooltipTemplateContext>>();
  readonly neuTooltipPosition = input<NeuTooltipPosition>('top');
  readonly neuTooltipDisabled = input<boolean>(false);

  private readonly _overlay = inject(Overlay);
  private readonly _elementRef = inject(ElementRef<HTMLElement>);
  private readonly _injector = inject(Injector);

  protected readonly _tooltipId = inject(NeuIdGenerator).getId('neu-tooltip-');

  /** Elementos HTML nativamente focusables que no necesitan tabindex extra / Natively focusable HTML elements that don't need extra tabindex */
  private readonly _NATIVE_FOCUSABLE = /^(a|button|input|select|textarea|details|summary)$/i;
  protected readonly _needsTabindex = () =>
    !this._NATIVE_FOCUSABLE.test(this._elementRef.nativeElement.tagName);

  private _overlayRef: OverlayRef | null = null;
  private _tooltipRef: ComponentRef<NeuTooltipOverlayComponent> | null = null;
  private _hideTimeout: ReturnType<typeof setTimeout> | null = null;
  protected readonly _isVisible = signal(false);

  private readonly _renderer = inject(Renderer2);
  private _listeners: (() => void)[] = [];
  private _resizeObserver?: ResizeObserver;

  constructor() {
    effect(() => {
      if (!this._isVisible()) return;
      const content = this.neuTooltip();
      if (!content || this.neuTooltipDisabled()) {
        this._detach();
        return;
      }
      this._tooltipRef?.setInput('text', content);
    });
  }

  ngOnInit(): void {
    const host = this._elementRef.nativeElement;
    if (this._needsTabindex() && !host.hasAttribute('tabindex')) {
      host.setAttribute('tabindex', '0');
    }
  }

  @HostListener('mouseenter')
  @HostListener('focus')
  show(): void {
    if (this.neuTooltipDisabled() || !this.neuTooltip()) return;
    if (this._hideTimeout) {
      clearTimeout(this._hideTimeout);
      this._hideTimeout = null;
    }
    if (this._overlayRef?.hasAttached()) return;

    this._createOverlay();
    const portal = new ComponentPortal(NeuTooltipOverlayComponent, null, this._injector);
    this._tooltipRef = this._overlayRef!.attach(portal);
    const trigger = this._elementRef.nativeElement;
    this._tooltipRef.setInput('context', { $implicit: trigger, trigger });
    this._tooltipRef.setInput('text', this.neuTooltip());
    addAriaReferencedId(trigger, 'aria-describedby', this._tooltipId);
    const overlay = this._overlayRef!;
    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(() => {
        if (overlay.hasAttached()) overlay.updatePosition();
      });
      this._resizeObserver.observe(this._tooltipRef.location.nativeElement);
    }
    // Subscribe only while open. Leave other keys to any parent overlay.
    this._listeners = [
      this._renderer.listen('document', 'keydown.escape', (event: KeyboardEvent) => this.dismiss(event)),
      this._renderer.listen(overlay.overlayElement, 'mouseenter', () => this.show()),
      this._renderer.listen(overlay.overlayElement, 'mouseleave', () => this.onMouseLeave()),
    ];
    this._tooltipRef.setInput('tooltipId', this._tooltipId);
    this._isVisible.set(true);
  }

  @HostListener('mouseleave')
  protected onMouseLeave(): void {
    const trigger = this._elementRef.nativeElement;
    if (trigger !== trigger.ownerDocument.activeElement) this.hide();
  }

  @HostListener('blur')
  hide(): void {
    if (this._hideTimeout) clearTimeout(this._hideTimeout);
    this._hideTimeout = setTimeout(() => this._detach(), 100);
  }

  @HostListener('keydown.escape', ['$event'])
  protected dismiss(event: Event): void {
    if (!(event instanceof KeyboardEvent) || !this._isVisible()) return;
    event.preventDefault();
    event.stopPropagation();
    this._detach();
  }

  private _createOverlay(): void {
    if (this._overlayRef) return;

    const positionStrategy = this._overlay
      .position()
      .flexibleConnectedTo(this._elementRef)
      .withViewportMargin(8)
      .withGrowAfterOpen(true)
      .withPositions(this._getPositions());

    this._overlayRef = this._overlay.create({
      positionStrategy,
      scrollStrategy: this._overlay.scrollStrategies.reposition(),
      panelClass: 'neu-tooltip-panel',
    });
  }

  private _getPositions(): ConnectedPosition[] {
    const map: Record<NeuTooltipPosition, ConnectedPosition> = {
      top: {
        originX: 'center',
        originY: 'top',
        overlayX: 'center',
        overlayY: 'bottom',
        offsetY: -8,
      },
      bottom: {
        originX: 'center',
        originY: 'bottom',
        overlayX: 'center',
        overlayY: 'top',
        offsetY: 8,
      },
      left: {
        originX: 'start',
        originY: 'center',
        overlayX: 'end',
        overlayY: 'center',
        offsetX: -8,
      },
      right: {
        originX: 'end',
        originY: 'center',
        overlayX: 'start',
        overlayY: 'center',
        offsetX: 8,
      },
    };
    return [map[this.neuTooltipPosition()], map['top'], map['bottom']];
  }

  private _detach(): void {
    if (this._hideTimeout) clearTimeout(this._hideTimeout);
    for (const remove of this._listeners) remove();
    this._listeners = [];
    this._resizeObserver?.disconnect();
    this._resizeObserver = undefined;
    if (this._isVisible()) {
      removeAriaReferencedId(this._elementRef.nativeElement, 'aria-describedby', this._tooltipId);
    }
    const overlayRef = this._overlayRef;
    this._overlayRef = null;
    this._tooltipRef = null;
    this._hideTimeout = null;
    this._isVisible.set(false);
    overlayRef?.dispose();
  }

  ngOnDestroy(): void {
    this._detach();
  }
}
