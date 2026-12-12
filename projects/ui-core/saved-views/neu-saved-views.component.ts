import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
import { NeuInputComponent } from '@neural-ui/core/input';
import { NeuButtonComponent } from '@neural-ui/core/button';

export interface NeuSavedView<T> {
  readonly name: string;
  readonly value: T;
}

@Component({
  selector: 'neu-saved-views',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NeuInputComponent, NeuButtonComponent],
  template: `
    <div class="row">
      <neu-input
        [floatingLabel]="false"
        [label]="label()"
        [(value)]="name"
        (keydown.enter)="$event.preventDefault(); save()"
        [disabled]="disabled()"
      />
      <button
        type="button"
        neu-button
        [disabled]="disabled() || !name().trim() || duplicate()"
        (click)="save()"
      >
        {{ es ? 'Guardar vista' : 'Save view' }}
      </button>
    </div>
    @if (duplicate()) {
      <span role="status">{{ es ? 'Ese nombre ya existe.' : 'This name is in use.' }}</span>
    }
    @for (view of views(); track $index) {
      <div class="view">
        <button
          type="button"
          neu-button
          variant="ghost"
          [disabled]="disabled()"
          (click)="applied.emit(view)"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M6 4h12v17l-6-4-6 4z" /></svg
          >{{ view.name }}
        </button>
        @if (shareable()) {
          <button
            type="button"
            neu-button
            variant="ghost"
            [disabled]="disabled()"
            [title]="es ? 'Compartir vista' : 'Share view'"
            [ariaLabel]="(es ? 'Compartir ' : 'Share ') + view.name"
            (click)="shared.emit(view)"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M12 15V3m-5 5 5-5 5 5M5 11H3v10h18V11h-2" />
            </svg>
          </button>
        }
        <button
          type="button"
          neu-button
          variant="ghost"
          [disabled]="disabled()"
          [title]="es ? 'Eliminar vista' : 'Remove view'"
          [ariaLabel]="(es ? 'Eliminar ' : 'Remove ') + view.name"
          (click)="remove($index)"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M4 6h16M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7" />
          </svg>
        </button>
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 0.75rem;
      container-type: inline-size;
    }
    .row {
      display: flex;
      align-items: end;
      gap: 0.75rem;
      flex-wrap: wrap;
      min-inline-size: 0;
    }
    neu-input {
      flex: 1 1 11rem;
      min-inline-size: 0;
    }
    .row:first-child button {
      min-block-size: 3rem;
    }
    button {
      max-inline-size: 100%;
      overflow-wrap: anywhere;
      white-space: normal;
    }
    .view {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      min-inline-size: 0;
      border-bottom: 1px solid var(--neu-border);
      padding-block-end: 0.625rem;
    }
    .view button:first-child {
      margin-inline-end: auto;
      min-inline-size: 0;
      justify-content: start;
      padding-inline: 0.375rem;
    }
    .view button:not(:first-child) {
      padding: 0;
      inline-size: 2.5rem;
      min-block-size: 2.5rem;
      flex-shrink: 0;
    }
    @container (max-width:22rem) {
      .row {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
      }
      .row:first-child button {
        min-block-size: 2.625rem;
      }
    }
  `,
})
export class NeuSavedViewsComponent<T> {
  protected readonly es = inject(NEURAL_LOCALE).toLowerCase().startsWith('es');
  readonly value = input.required<T>();
  readonly views = model<readonly NeuSavedView<T>[]>([]);
  readonly label = input(this.es ? 'Nombre de la vista' : 'View name');
  readonly disabled = input(false);
  readonly shareable = input(false);
  readonly applied = output<NeuSavedView<T>>();
  readonly shared = output<NeuSavedView<T>>();
  protected readonly name = signal('');
  protected readonly duplicate = computed(() =>
    this.views().some((v) => v.name.trim().toLowerCase() === this.name().trim().toLowerCase()),
  );
  protected save(): void {
    const name = this.name().trim();
    if (!name || this.disabled() || this.duplicate()) return;
    this.views.update((items) => [...items, { name, value: this.value() }]);
    this.name.set('');
  }
  protected remove(index: number): void {
    if (!this.disabled()) this.views.update((items) => items.filter((_, i) => i !== index));
  }
}
