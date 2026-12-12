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
import { NeuDataViewComponent, NeuDataViewItemDirective } from '@neural-ui/core/data-view';
import { NeuButtonComponent } from '@neural-ui/core/button';
import { NeuInputComponent } from '@neural-ui/core/input';
import { NeuUploaderComponent } from '@neural-ui/core/uploader';

export interface NeuFileEntry {
  readonly id: string;
  readonly parentId: string | null;
  readonly name: string;
  readonly kind: 'file' | 'folder';
  readonly readonly?: boolean;
}

export type NeuFileRequest =
  | { kind: 'open' | 'remove'; entry: NeuFileEntry }
  | { kind: 'rename'; entry: NeuFileEntry; name: string }
  | { kind: 'create'; parentId: string | null; name: string }
  | { kind: 'upload'; parentId: string | null; files: readonly File[] };

@Component({
  selector: 'neu-file-manager',
  imports: [
    NeuDataViewComponent,
    NeuDataViewItemDirective,
    NeuButtonComponent,
    NeuInputComponent,
    NeuUploaderComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav [attr.aria-label]="rootLabel()">
      <button neu-button variant="ghost" type="button" (click)="navigate(null)">
        {{ rootLabel() }}
      </button>
      @for (folder of trail(); track folder.id) {
        <span aria-hidden="true">/</span>
        <button neu-button variant="ghost" type="button" (click)="navigate(folder.id)">
          {{ folder.name }}
        </button>
      }
    </nav>
    @if (writable()) {
      <div class="actions">
        <button neu-button type="button" (click)="begin('create')">
          {{ es ? 'Nueva carpeta' : 'New folder' }}
        </button>
        <button neu-button type="button" variant="outline" (click)="begin('upload')">
          {{ es ? 'Subir archivos' : 'Upload files' }}
        </button>
      </div>
      @if (task(); as action) {
        <div class="editor">
          @if (action === 'upload') {
            <neu-uploader
              [label]="es ? 'Archivos' : 'Files'"
              [value]="files()"
              (valueChange)="files.set($event)"
              [chooseLabel]="es ? 'Elegir archivos' : 'Choose files'"
              [fileCountSingularLabel]="es ? 'archivo' : 'file'"
              [fileCountPluralLabel]="es ? 'archivos' : 'files'"
              [dropzoneLabel]="es ? 'Suelta aquí los archivos' : 'Drop files here'"
              [duplicateFileMessage]="es ? 'Este archivo ya está en la lista.' : 'This file is already listed.'"
              [clearLabel]="es ? 'Borrar' : 'Clear'"
              [placeholder]="es ? 'Arrastra o elige archivos.' : 'Drop or choose files.'"
              [showProgress]="false"
              [listAriaLabel]="es ? 'Archivos' : 'Files'"
              [removeAriaLabel]="es ? 'Quitar' : 'Remove'"
            />
          } @else if (action === 'remove') {
            <strong
              >{{ es ? '¿Eliminar este elemento?' : 'Remove this item?' }}
              {{ selected()?.name }}</strong
            >
          } @else {
            <neu-input
              [floatingLabel]="false"
              [label]="es ? 'Nombre' : 'Name'"
              [value]="name()"
              (valueChange)="name.set($event)"
              [invalid]="!!name() && !!nameError()"
              [errorMessage]="nameError()"
            />
          }
          <div class="actions">
            <button type="button" neu-button [disabled]="!canSubmit()" (click)="submit()">
              {{ es ? 'Confirmar' : 'Confirm' }}
            </button>
            <button type="button" neu-button variant="outline" (click)="reset()">
              {{ es ? 'Cancelar' : 'Cancel' }}
            </button>
          </div>
        </div>
      }
    }
    @for (directory of [parent()]; track folderKey(directory)) {
      <neu-data-view
        [items]="children()"
        [searchFields]="['name']"
        [viewSwitcher]="false"
        [searchPlaceholder]="es ? 'Buscar en esta carpeta' : 'Search this folder'"
        [searchAriaLabel]="es ? 'Buscar' : 'Search'"
        [emptyLabel]="es ? 'Sin resultados' : 'No results'"
        [previousLabel]="es ? 'Anterior' : 'Previous'"
        [nextLabel]="es ? 'Siguiente' : 'Next'"
      >
        <ng-template neuDataViewItem let-entry>
          <div class="entry">
            <div>
              <small>{{
                entry.kind === 'folder' ? (es ? 'Carpeta' : 'Folder') : es ? 'Archivo' : 'File'
              }}</small>
              <button neu-button type="button" variant="ghost" (click)="open(entry)">
                {{ entry.name }}
              </button>
            </div>
            @if (writable() && !entry.readonly) {
              <div class="actions">
                <button
                  neu-button
                  type="button"
                  variant="outline"
                  size="sm"
                  (click)="begin('rename', entry)"
                >
                  {{ es ? 'Renombrar' : 'Rename' }}
                </button>
                <button
                  neu-button
                  type="button"
                  variant="ghost"
                  size="sm"
                  (click)="begin('remove', entry)"
                >
                  {{ es ? 'Eliminar' : 'Remove' }}
                </button>
              </div>
            }
          </div>
        </ng-template>
      </neu-data-view>
    }
  `,
  styles: `
    :host,
    .editor {
      display: grid;
      min-width: 0;
      gap: var(--neu-space-4);
      overflow-wrap: anywhere;
    }
    nav,
    .entry,
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--neu-space-2);
    }
    .entry {
      justify-content: space-between;
    }
    .editor {
      padding: var(--neu-space-3);
      border: 1px solid var(--neu-border);
      border-radius: var(--neu-radius-md);
    }
    button,
    .entry > div,
    neu-data-view {
      min-width: 0;
      max-width: 100%;
      white-space: normal;
    }
    small {
      color: var(--neu-text-muted);
    }
  `,
})
export class NeuFileManagerComponent {
  protected readonly es = inject(NEURAL_LOCALE).toLowerCase().startsWith('es');
  readonly entries = input.required<readonly NeuFileEntry[]>();
  readonly folderId = model<string | null>(null);
  readonly readonly = input(false);
  readonly rootLabel = input(this.es ? 'Archivos' : 'Files');
  /** The host validates permissions and replaces entries only after persistence succeeds. */
  readonly request = output<NeuFileRequest>();
  protected readonly trail = computed(() => {
    const byId = new Map(this.entries().map((item) => [item.id, item]));
    const seen = new Set<string>();
    const path: NeuFileEntry[] = [];
    let id = this.folderId();
    while (id !== null) {
      const current = byId.get(id);
      if (!current || current.kind !== 'folder' || seen.has(id)) return [];
      seen.add(id);
      path.push(current);
      id = current.parentId;
    }
    return path.reverse();
  });
  protected readonly parent = computed(() => this.trail().at(-1)?.id ?? null);
  protected folderKey(id: string | null): string {
    return id === null ? 'root' : 'folder:' + id;
  }
  protected readonly writable = computed(
    () => !this.readonly() && !this.trail().some((folder) => folder.readonly),
  );
  protected readonly children = computed(() =>
    this.entries().filter((entry) => entry.parentId === this.parent()),
  );
  private readonly action = signal<{
    kind: 'create' | 'rename' | 'remove' | 'upload';
    id?: string;
    parent: string | null;
  } | null>(null);
  protected readonly task = computed(() =>
    this.action()?.parent === this.parent() ? this.action()?.kind : null,
  );
  protected readonly selected = computed(() =>
    this.children().find((entry) => entry.id === this.action()?.id),
  );
  protected readonly name = signal('');
  protected readonly files = signal<readonly File[]>([]);
  protected readonly nameError = computed(() => {
    const value = this.name().trim();
    if (!value || value === '.' || value === '..' || /[\\/\u0000-\u001f]/.test(value))
      return this.es ? 'Nombre no válido' : 'Invalid name';
    if (
      this.children().some(
        (e) => e.id !== this.selected()?.id && e.name.toLowerCase() === value.toLowerCase(),
      )
    ) {
      return this.es ? 'Este nombre ya existe' : 'Name already in use';
    }
    return '';
  });
  protected readonly canSubmit = computed(() => {
    if (!this.writable()) return false;
    switch (this.task()) {
      case 'create':
        return !this.nameError();
      case 'upload':
        return !!this.files().length;
      case 'rename':
        return !!this.selected() && !this.selected()?.readonly && !this.nameError();
      case 'remove':
        return !!this.selected() && !this.selected()?.readonly;
      default:
        return false;
    }
  });

  protected open(entry: NeuFileEntry): void {
    if (entry.kind === 'folder') this.navigate(entry.id);
    else this.request.emit({ kind: 'open', entry });
  }

  protected navigate(id: string | null): void {
    this.reset();
    this.folderId.set(id);
  }

  protected begin(kind: 'create' | 'rename' | 'remove' | 'upload', entry?: NeuFileEntry): void {
    this.reset();
    this.name.set(entry?.name ?? '');
    this.action.set({ kind, id: entry?.id, parent: this.parent() });
  }

  protected submit(): void {
    if (!this.canSubmit()) return;
    const name = this.name().trim();
    const parentId = this.parent();
    const entry = this.selected();
    switch (this.task()) {
      case 'create':
        this.request.emit({ kind: 'create', parentId, name });
        break;
      case 'upload':
        this.request.emit({ kind: 'upload', parentId, files: this.files() });
        break;
      case 'remove':
        if (entry) this.request.emit({ kind: 'remove', entry });
        break;
      case 'rename':
        if (entry) this.request.emit({ kind: 'rename', entry, name });
        break;
    }
    this.reset();
  }

  protected reset(): void {
    this.action.set(null);
    this.name.set('');
    this.files.set([]);
  }
}
