import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** A label and a projected value grouped inside a description list. */
@Component({
  selector: 'div[neu-detail-item]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dt>{{ label() }}</dt>
    <dd><ng-content /></dd>
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--neu-space-1);
      min-inline-size: 0;
      align-content: start;
    }

    dt {
      color: var(--neu-text-muted);
      font-size: var(--neu-text-sm);
      font-weight: var(--neu-font-weight-semibold, 600);
      overflow-wrap: anywhere;
    }

    dd {
      margin: 0;
      min-inline-size: 0;
      color: var(--neu-text);
      overflow-wrap: anywhere;
    }
  `,
})
export class NeuDetailItemComponent {
  readonly label = input.required<string>();
}

/** A responsive description list for read-only record details. */
@Component({
  selector: 'neu-detail-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dl [attr.aria-label]="ariaLabel() || null" [style.--neu-detail-columns]="resolvedColumns()">
      <ng-content select="[neu-detail-item]" />
    </dl>
  `,
  styles: `
    :host {
      display: block;
      min-inline-size: 0;
    }

    dl {
      --neu-detail-gap: var(--neu-space-4);
      display: grid;
      grid-template-columns: repeat(
        auto-fit,
        minmax(min(100%, max(12rem, calc((100% + var(--neu-detail-gap)) / var(--neu-detail-columns) - var(--neu-detail-gap)))), 1fr)
      );
      gap: var(--neu-detail-gap);
      margin: 0;
    }
  `,
})
export class NeuDetailListComponent {
  /** Maximum columns, from one to four. The list wraps as its own width shrinks. */
  readonly columns = input(2);
  readonly ariaLabel = input('');

  protected readonly resolvedColumns = computed(() => {
    const columns = this.columns();
    return Number.isFinite(columns) ? Math.min(4, Math.max(1, Math.round(columns))) : 2;
  });
}
