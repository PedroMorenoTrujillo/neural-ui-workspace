import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  model,
  output,
} from '@angular/core';
import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
import { NeuTextareaComponent } from '@neural-ui/core/textarea';
import { NeuButtonComponent } from '@neural-ui/core/button';

function parse(text: string): { ok: true; data: unknown } | { ok: false } {
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}
function nodeAt(root: unknown, keys: readonly string[]): unknown {
  let node = root;
  for (const key of keys) {
    if (node === null || typeof node !== 'object' || !Object.hasOwn(node, key)) return undefined;
    node = (node as Record<string, unknown>)[key];
  }
  return node;
}
@Component({
  selector: 'neu-json-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NeuTextareaComponent, NeuButtonComponent],
  template: `
    <div class="row">
      <button
        type="button"
        neu-button
        variant="outline"
        [disabled]="!path().length || dirty()"
        (click)="up()"
      >
        {{ es ? 'Subir un nivel' : 'Up one level' }}
      </button>
      <code>{{ pointer() || '/' }}</code>
    </div>
    @if (keys().length) {
      <div class="row children">
        @for (key of keys(); track key) {
          <button
            type="button"
            neu-button
            variant="ghost"
            [disabled]="dirty()"
            (click)="enter(key)"
          >
            {{ key || '""' }}
          </button>
        }
      </div>
    }
    <neu-textarea
      [label]="label()"
      [rows]="rows()"
      [readonly]="readonly()"
      [(value)]="draft"
      [invalid]="!!problem()"
      [errorMessage]="problem()"
    />
    @if (!readonly()) {
      <div class="row actions">
        <button type="button" neu-button [disabled]="!!problem() || !dirty()" (click)="apply()">
          {{ es ? 'Aplicar cambios' : 'Apply changes' }}
        </button>
        <button
          type="button"
          neu-button
          variant="outline"
          [disabled]="!parsed().ok"
          (click)="format()"
        >
          {{ es ? 'Formatear' : 'Format' }}
        </button>
        <button
          type="button"
          neu-button
          variant="ghost"
          [disabled]="!dirty()"
          (click)="draft.set(original())"
        >
          {{ es ? 'Descartar' : 'Discard' }}
        </button>
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--neu-space-4);
      container-type: inline-size;
    }
    @container (max-width: 26rem) {
      .row.actions {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .actions button {
        padding-inline: var(--neu-space-1);
      }
      .actions button:first-child {
        grid-column: 1 / -1;
      }
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--neu-space-2);
      overflow-wrap: anywhere;
    }
    .children {
      max-block-size: 12rem;
      overflow: auto;
    }
    button {
      max-inline-size: 100%;
      white-space: normal;
      overflow-wrap: anywhere;
    }
  `,
})
export class NeuJsonEditorComponent {
  protected readonly es = inject(NEURAL_LOCALE).toLowerCase().startsWith('es');
  readonly value = model('{}');
  readonly label = input(this.es ? 'Contenido JSON' : 'JSON content');
  readonly rows = input(9);
  readonly readonly = input(false);
  readonly validate = input<((data: unknown) => string | null) | undefined>();
  readonly committed = output<unknown>();
  protected readonly path = linkedSignal<readonly string[]>(() => {
    this.value();
    return [];
  });
  protected readonly pointer = computed(() =>
    this.path()
      .map((k) => '/' + k.replaceAll('~', '~0').replaceAll('/', '~1'))
      .join(''),
  );
  private readonly node = computed(() => {
    const root = parse(this.value());
    return root.ok ? nodeAt(root.data, this.path()) : undefined;
  });
  protected readonly original = computed(() =>
    this.path().length ? JSON.stringify(this.node(), null, 2) : this.value(),
  );
  protected readonly draft = linkedSignal(() => this.original());
  protected readonly dirty = computed(() => this.draft() !== this.original());
  protected readonly parsed = computed(() => parse(this.draft()));
  protected readonly keys = computed(() => {
    const n = this.node();
    return n && typeof n === 'object' ? Object.keys(n) : [];
  });
  private readonly candidate = computed(() => {
    const part = this.parsed();
    const path = this.path();
    if (!part.ok || !path.length) return part;
    const root = parse(this.value());
    if (!root.ok) return root;
    const parent = nodeAt(root.data, path.slice(0, -1));
    const key = path[path.length - 1];
    if (!parent || typeof parent !== 'object' || !Object.hasOwn(parent, key))
      return { ok: false } as const;
    (parent as Record<string, unknown>)[key] = part.data;
    return root;
  });
  protected readonly problem = computed(() => {
    const result = this.candidate();
    if (!result.ok)
      return this.es ? 'JSON no válido. Revisa la sintaxis.' : 'Invalid JSON. Check the syntax.';
    try {
      return this.validate()?.(result.data) ?? '';
    } catch {
      return this.es ? 'No se ha podido validar el documento.' : 'Unable to validate the document.';
    }
  });
  protected up(): void {
    if (!this.dirty()) this.path.update((p) => p.slice(0, -1));
  }
  protected enter(key: string): void {
    if (!this.dirty()) this.path.update((p) => [...p, key]);
  }
  protected format(): void {
    const part = this.parsed();
    if (part.ok && !this.readonly()) this.draft.set(JSON.stringify(part.data, null, 2));
  }
  protected apply(): void {
    const next = this.candidate();
    if (this.readonly() || !next.ok || this.problem() || !this.dirty()) return;
    this.value.set(this.path().length ? JSON.stringify(next.data, null, 2) : this.draft());
    this.path.set([]);
    this.draft.set(this.value());
    this.committed.emit(next.data);
  }
}
