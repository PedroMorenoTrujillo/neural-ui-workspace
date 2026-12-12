import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import type { FormValueControl } from '@angular/forms/signals';
import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
import { NeuButtonComponent } from '@neural-ui/core/button';

export interface NeuSignaturePoint {
  readonly x: number;
  readonly y: number;
}
/** Normalized coordinates, independent of display resolution. */
export type NeuSignature = readonly (readonly NeuSignaturePoint[])[];

@Component({
  selector: 'neu-signature-pad',
  imports: [NeuButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="group" [attr.aria-label]="label()">
      <strong>{{ label() }}</strong>
      <svg
        #surface
        tabindex="-1"
        viewBox="0 0 600 200"
        role="img"
        [attr.aria-label]="label()"
        [class.writable]="!disabled() && !readonly()"
        (pointerdown)="start($event)"
        (pointermove)="move($event)"
        (pointerup)="finish($event)"
        (pointercancel)="cancel($event)"
        (lostpointercapture)="cancel($event)"
      >
        <g
          fill="none"
          stroke="#142439"
          stroke-width="3"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          @for (path of paths(); track $index) {
            <path [attr.d]="path" />
          }
          <path [attr.d]="draftPath()" />
        </g>
      </svg>
      @if (!readonly()) {
        <div class="actions">
          <button
            neu-button
            type="button"
            variant="outline"
            [disabled]="disabled() || !value().length"
            (click)="undo()"
          >
            {{ undoLabel() }}
          </button>
          <button
            neu-button
            type="button"
            variant="outline"
            [disabled]="disabled() || !value().length"
            (click)="clear()"
          >
            {{ clearLabel() }}
          </button>
          <ng-content select="[neuSignatureAction]" />
        </div>
      }
    </div>
  `,
  styles: `
    :host,
    [role='group'] {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--neu-space-4);
      min-width: 0;
    }
    strong {
      overflow-wrap: anywhere;
    }
    svg {
      display: block;
      width: 100%;
      aspect-ratio: 3;
      background: white;
      border-radius: var(--neu-radius-md);
      outline: 1px solid var(--neu-border);
    }
    .writable {
      cursor: crosshair;
      touch-action: none;
      user-select: none;
    }
    svg:focus-visible {
      outline: 2px solid var(--neu-primary);
      outline-offset: 2px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: var(--neu-space-3);
      container-type: inline-size;
    }
    .actions button {
      max-inline-size: 100%;
      white-space: normal;
      overflow-wrap: anywhere;
      line-height: 1.3;
    }
    @container (max-width: 28rem) {
      .actions button {
        flex: 1 1 6rem;
        padding-inline: var(--neu-space-2);
        min-block-size: 2.75rem;
      }
    }
  `,
})
export class NeuSignaturePadComponent implements FormValueControl<NeuSignature> {
  private readonly doc = inject(DOCUMENT);
  private readonly es = inject(NEURAL_LOCALE).toLowerCase().startsWith('es');
  readonly value = model<NeuSignature>([]);
  readonly touch = output<void>();
  readonly disabled = input(false);
  readonly readonly = input(false);
  readonly label = input(this.es ? 'Firma' : 'Signature');
  readonly undoLabel = input(this.es ? 'Deshacer' : 'Undo');
  readonly clearLabel = input(this.es ? 'Borrar' : 'Clear');
  private active: number | null = null;
  private readonly surface = viewChild<ElementRef<SVGSVGElement>>('surface');
  private readonly draft = signal<readonly NeuSignaturePoint[]>([]);
  protected readonly paths = computed(() => this.value().map(pathFor));
  protected readonly draftPath = computed(() => pathFor(this.draft()));

  protected start(event: PointerEvent): void {
    if (this.active !== null || event.button !== 0 || this.disabled() || this.readonly()) return;
    const surface = event.currentTarget as SVGSVGElement;
    surface.setPointerCapture(event.pointerId);
    this.active = event.pointerId;
    this.move(event);
  }

  protected move(event: PointerEvent): void {
    if (event.pointerId !== this.active) return;
    if (this.disabled() || this.readonly()) return this.cancel(event);
    const rect = (event.currentTarget as SVGSVGElement).getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = clamp((event.clientX - rect.left) / rect.width);
    const y = clamp((event.clientY - rect.top) / rect.height);
    const last = this.draft().at(-1);
    if (!last || Math.abs(last.x - x) * 600 >= 0.5 || Math.abs(last.y - y) * 200 >= 0.5) {
      this.draft.update((points) => [...points, { x, y }]);
    }
  }

  protected finish(event: PointerEvent): void {
    this.move(event);
    if (this.active !== event.pointerId) return;
    const stroke = this.draft();
    this.cancel(event);
    if (stroke.length) {
      this.value.update((strokes) => [...strokes, stroke]);
      this.touch.emit();
    }
  }

  protected cancel(event: PointerEvent): void {
    if (this.active !== event.pointerId) return;
    this.reset();
  }

  focus(options?: FocusOptions): void {
    if (!this.disabled()) this.surface()?.nativeElement.focus(options);
  }

  /** Signal Forms owns the committed value. Discard only the unfinished stroke. */
  reset(): void {
    this.active = null;
    this.draft.set([]);
  }

  undo(): void {
    if (!this.disabled() && !this.readonly()) this.value.update((strokes) => strokes.slice(0, -1));
  }

  clear(): void {
    if (!this.disabled() && !this.readonly()) this.value.set([]);
  }

  /** Render the committed strokes at double resolution, without screen controls. */
  toPng(): string | null {
    if (!this.value().length || typeof Path2D === 'undefined') return null;
    const canvas = this.doc.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.scale(2, 2);
    ctx.strokeStyle = '#142439';
    ctx.lineWidth = 3;
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const path of this.paths()) ctx.stroke(new Path2D(path));
    return canvas.toDataURL('image/png');
  }
}

function clamp(n: number): number {
  return Math.min(1, Math.max(0, n));
}

function pathFor(stroke: readonly NeuSignaturePoint[]): string {
  if (!stroke.length) return '';
  return (
    'M' +
    stroke.map((p) => Math.round(clamp(p.x) * 600) + ' ' + Math.round(clamp(p.y) * 200)).join('L') +
    'l0.01 0'
  );
}
