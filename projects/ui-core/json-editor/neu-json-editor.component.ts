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
    <div class="tree">
      <div class="path">
        @if (path().length) {
          <button
            type="button"
            neu-button
            size="sm"
            tone="neutral"
            variant="ghost"
            [ariaLabel]="es ? 'Subir un nivel' : 'Up one level'"
            [disabled]="dirty()"
            (click)="up()"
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
              <path d="M19 12H5m7-7-7 7 7 7" />
            </svg>
          </button>
          <code>{{ pointer() }}</code>
        } @else {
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
            <path d="M9 4H5v6l-2 2 2 2v6h4m6-16h4v6l2 2-2 2v6h-4" /></svg
          ><strong>{{ es ? 'Documento' : 'Document' }}</strong>
        }
      </div>
      @if (keys().length) {
        <div class="keys">
          @for (key of keys(); track key) {
            <button
              type="button"
              neu-button
              size="sm"
              variant="ghost"
              [disabled]="dirty()"
              (click)="enter(key)"
            >
              {{ key || '""'
              }}<svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
                focusable="false"
              >
                <path d="m9 6 6 6-6 6" />
              </svg>
            </button>
          }
        </div>
      }
    </div>
    <neu-textarea
      [label]="label()"
      [rows]="rows()"
      [readonly]="readonly()"
      [(value)]="draft"
      [invalid]="!!problem()"
      [errorMessage]="problem()"
    />
    @if (!readonly()) {
      <div class="actions">
        <button
          type="button"
          neu-button
          size="sm"
          tone="neutral"
          variant="outline"
          [disabled]="!parsed().ok"
          (click)="format()"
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
            <path d="M4 5h16M8 10h12M8 15h12M4 20h16" />
          </svg>
          {{ es ? 'Formatear' : 'Format' }}
        </button>
        @if (dirty()) {
          <button
            type="button"
            neu-button
            size="sm"
            tone="neutral"
            variant="ghost"
            (click)="draft.set(original())"
          >
            {{ es ? 'Descartar' : 'Discard' }}
          </button>
        }
        <button
          type="button"
          neu-button
          size="sm"
          [disabled]="!!problem() || !dirty()"
          (click)="apply()"
        >
          {{ es ? 'Aplicar cambios' : 'Apply changes' }}
        </button>
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      container-type: inline-size;
      gap: var(--neu-space-5);
      grid-template-columns: minmax(0, 1fr);
    }
    .tree,
    .keys,
    .path,
    .actions {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
      min-inline-size: 0;
    }
    .tree {
      background: color-mix(in srgb, var(--neu-primary) 5%, transparent);
      border-radius: var(--neu-radius-md);
      padding: 0.5rem 0.75rem;
      gap: 0.75rem;
      font-size: 0.875rem;
      overflow-wrap: anywhere;
    }
    .path {
      gap: 0.5rem;
      min-block-size: 2rem;
    }
    .keys {
      max-block-size: 10rem;
      overflow: auto;
      gap: 0.25rem;
    }
    .keys button {
      padding-inline: 0.5rem;
    }
    .actions {
      justify-content: end;
      gap: 0.75rem;
    }
    .actions button:first-child {
      margin-inline-end: auto;
    }
    button {
      max-inline-size: 100%;
      overflow-wrap: anywhere;
      white-space: normal;
    }
    neu-textarea {
      --neu-font-sans: ui-monospace, SFMono-Regular, Consolas, monospace;
    }
    @container (max-width:26rem) {
      .actions {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.5rem;
      }
      .actions button {
        padding-inline: 0.375rem;
        min-block-size: 2.625rem;
      }
      .actions button:first-child {
        margin: 0;
      }
      .actions button:nth-child(3) {
        grid-column: 1/-1;
      }
      .tree {
        gap: 0.25rem;
      }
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
