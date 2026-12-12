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
      <neu-input [floatingLabel]="false" [label]="label()" [(value)]="name" [disabled]="disabled()" />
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
      <div class="row">
        <button
          type="button"
          neu-button
          variant="outline"
          [disabled]="disabled()"
          (click)="applied.emit(view)"
        >
          {{ view.name }}
        </button>
        @if (shareable()) {
          <button
            type="button"
            neu-button
            variant="ghost"
            [disabled]="disabled()"
            [ariaLabel]="(es ? 'Compartir ' : 'Share ') + view.name"
            (click)="shared.emit(view)"
          >
            {{ es ? 'Compartir' : 'Share' }}
          </button>
        }
        <button
          type="button"
          neu-button
          variant="ghost"
          [disabled]="disabled()"
          [ariaLabel]="(es ? 'Eliminar ' : 'Remove ') + view.name"
          (click)="remove($index)"
        >
          {{ es ? 'Eliminar' : 'Remove' }}
        </button>
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      min-inline-size: 0;
      gap: var(--neu-space-4);
    }
    .row {
      display: flex;
      align-items: end;
      gap: var(--neu-space-3);
      flex-wrap: wrap;
      min-inline-size: 0;
    }
    neu-input {
      flex: 1 1 12rem;
      min-inline-size: 0;
    }
    button {
      max-inline-size: 100%;
      overflow-wrap: anywhere;
      white-space: normal;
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
