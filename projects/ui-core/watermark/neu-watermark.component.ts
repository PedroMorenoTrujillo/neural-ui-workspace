import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { NeuIdGenerator } from '@neural-ui/core/internal';

@Component({
  selector: 'neu-watermark',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-content />
    @if (text()) {
      <svg
        aria-hidden="true"
        focusable="false"
        width="100%"
        height="100%"
        [style.opacity]="alpha()"
      >
        <defs>
          <pattern
            [attr.id]="pattern"
            patternUnits="userSpaceOnUse"
            [attr.width]="tile()"
            [attr.height]="tile() / 2"
          >
            <text
              text-anchor="middle"
              dominant-baseline="central"
              [attr.x]="tile() / 2"
              [attr.y]="tile() / 4"
              [attr.transform]="'rotate(' + angle() + ' ' + tile() / 2 + ' ' + tile() / 4 + ')'"
              fill="currentColor"
            >
              {{ text() }}
            </text>
          </pattern>
        </defs>
        <rect width="100%" height="100%" [attr.fill]="'url(#' + pattern + ')'" />
      </svg>
    }
  `,
  styles: `
    :host {
      display: block;
      position: relative;
      isolation: isolate;
      min-inline-size: 0;
    }
    svg {
      position: absolute;
      inset: 0;
      pointer-events: none;
      user-select: none;
      z-index: 1;
      color: var(--neu-watermark-color, currentColor);
      font: 600 var(--neu-watermark-size, 1rem) sans-serif;
    }
  `,
})
export class NeuWatermarkComponent {
  readonly text = input.required<string>();
  readonly rotation = input(-24);
  readonly opacity = input(0.16);
  readonly spacing = input(240);
  protected readonly pattern = inject(NeuIdGenerator).getId('neu-watermark-');
  protected readonly tile = computed(() =>
    Number.isFinite(this.spacing()) ? Math.max(64, this.spacing()) : 240,
  );
  protected readonly angle = computed(() =>
    Number.isFinite(this.rotation()) ? this.rotation() % 360 : 0,
  );
  protected readonly alpha = computed(() =>
    Number.isFinite(this.opacity()) ? Math.max(0, Math.min(1, this.opacity())) : 0.16,
  );
}
