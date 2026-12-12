import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
import { encode } from 'uqr';

@Component({
  selector: 'neu-qr-code',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (symbol(); as qr) {
      <svg
        role="img"
        [attr.aria-label]="label()"
        [attr.width]="size()"
        [attr.height]="size()"
        [attr.viewBox]="qr.viewBox"
        shape-rendering="crispEdges"
      >
        <rect width="100%" height="100%" fill="white" />
        <path [attr.d]="qr.path" fill="black" />
      </svg>
    } @else if (value()) {
      <span role="alert">{{ errorLabel() }}</span>
    }
  `,
  styles: `
    :host {
      display: block;
      min-inline-size: 0;
    }
    svg {
      display: block;
      max-width: 100%;
      height: auto;
    }
  `,
})
export class NeuQrCodeComponent {
  private readonly es = inject(NEURAL_LOCALE).toLowerCase().startsWith('es');
  readonly value = input.required<string>();
  readonly label = input(this.es ? 'Código QR' : 'QR code');
  readonly errorLabel = input(
    this.es ? 'El contenido es demasiado largo.' : 'The content is too long.',
  );
  readonly size = input(192);
  readonly correction = input<'L' | 'M' | 'Q' | 'H'>('M');

  protected readonly symbol = computed(() => {
    const value = this.value();
    if (!value || value.length > 7089) return null;
    try {
      const { data } = encode(value, { border: 4, ecc: this.correction(), boostEcc: false });
      const path = data
        .map((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')).join(''))
        .join('');
      return { viewBox: `0 0 ${data.length} ${data.length}`, path };
    } catch {
      return null;
    }
  });

  /** A self-contained, scalable download. No user text is interpolated into markup. */
  toSvg(): string | null {
    const qr = this.symbol();
    return qr
      ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${qr.viewBox}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="${qr.path}"/></svg>`
      : null;
  }
}
