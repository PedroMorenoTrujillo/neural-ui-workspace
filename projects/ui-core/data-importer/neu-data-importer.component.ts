import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
import { NeuInputComponent } from '@neural-ui/core/input';
import { NeuUploaderComponent } from '@neural-ui/core/uploader';
import { NeuSelectComponent } from '@neural-ui/core/select';
import { NeuButtonComponent } from '@neural-ui/core/button';
import { NeuTableComponent, type NeuTableColumn } from '@neural-ui/core/table';
import { parseNeuDelimitedRows } from '@neural-ui/core/internal';

export interface NeuImportColumn {
  readonly key: string;
  readonly label: string;
  readonly required?: boolean;
  readonly validate?: (value: string) => string | null;
}

type RecordRow = Readonly<Record<string, string>>;

@Component({
  selector: 'neu-data-importer',
  imports: [
    NeuInputComponent,
    NeuUploaderComponent,
    NeuSelectComponent,
    NeuButtonComponent,
    NeuTableComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <neu-uploader
      accept=".csv,.tsv,.xlsx"
      [multiple]="false"
      [disabled]="disabled()"
      [label]="label()"
      [value]="files()"
      (valueChange)="load($event)"
      (filesRejected)="reject($event[0].message)"
      [chooseLabel]="es ? 'Elegir archivo' : 'Choose file'"
      [fileCountSingularLabel]="es ? 'archivo' : 'file'"
      [fileCountPluralLabel]="es ? 'archivos' : 'files'"
      [clearLabel]="es ? 'Borrar' : 'Clear'"
      [placeholder]="es ? 'Arrastra un archivo o selecciónalo.' : 'Drop or select a file.'"
      [acceptedTypesLabel]="es ? 'Formatos' : 'Formats'"
      [showProgress]="false"
      [invalidTypeMessage]="es ? 'Formato no admitido.' : 'Unsupported format.'"
      [removeAriaLabel]="es ? 'Quitar archivo' : 'Remove file'"
      [listAriaLabel]="es ? 'Archivos' : 'Files'"
      [dropzoneLabel]="label()"
    />
    @if (loading()) {
      <span role="status">{{ es ? 'Leyendo…' : 'Reading…' }}</span>
    }
    @if (error()) {
      <span role="alert">{{ error() }}</span>
    }
    @if (sheet().length) {
      <div class="mapping">
        @for (column of columns(); track column.key; let i = $index) {
          <neu-select
            mode="single"
            [label]="column.label + (column.required ? ' *' : '')"
            [options]="options()"
            [value]="mapping()[i]"
            [disabled]="disabled()"
            [fluid]="true"
            (valueChange)="map(i, $event)"
          />
        }
      </div>
      @if (result(); as preview) {
        <span role="status">{{ es ? 'Filas' : 'Rows' }} · {{ preview.rows.length }}</span>
        @if (preview.issue) {
          <span role="alert">{{ preview.issue }}</span>
          @if (editable() && preview.invalidCell; as cell) {
            <div class="mapping">
              <neu-input
                [floatingLabel]="false"
                [label]="(es ? 'Corregir ' : 'Correct ') + cell.label + ' · ' + (cell.row + 1)"
                [disabled]="disabled()"
                [(value)]="correction"
                (keydown.enter)="correct()"
              />
              <button
                type="button"
                neu-button
                variant="outline"
                [disabled]="disabled() || correction() === cell.value"
                (click)="correct()"
              >
                {{ es ? 'Aplicar corrección' : 'Apply correction' }}
              </button>
            </div>
          }
        }
        @if (preview.rows.length) {
          <span>{{
            preview.start
              ? (es ? 'Vista previa desde la fila ' : 'Preview from row ') + (preview.start + 2)
              : es
                ? 'Vista previa (hasta 5 filas)'
                : 'Preview (up to 5 rows)'
          }}</span>
          <neu-table [rowKey]="rowKey" [data]="preview.sample" [columns]="previewColumns()" />
        }
        <button
          type="button"
          neu-button
          [disabled]="disabled() || !!preview.issue || !preview.rows.length"
          (click)="confirm()"
        >
          {{ confirmLabel() }}
        </button>
      }
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--neu-space-5);
      min-width: 0;
      container-type: inline-size;
      overflow-wrap: anywhere;
    }
    .mapping {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
      gap: var(--neu-space-4);
    }
    neu-table {
      display: block;
      min-width: 0;
      overflow: auto;
    }
    button {
      justify-self: end;
      max-inline-size: 100%;
      white-space: normal;
      line-height: 1.3;
    }
    @container (max-width: 24rem) {
      button {
        justify-self: stretch;
        min-block-size: 2.75rem;
      }
    }
    [role='alert'] {
      color: var(--neu-error-text);
      background: var(--neu-error-bg);
      padding: var(--neu-space-3);
      border-radius: var(--neu-radius-md);
      overflow-wrap: anywhere;
    }
  `,
})
export class NeuDataImporterComponent {
  protected readonly es = inject(NEURAL_LOCALE).toLowerCase().startsWith('es');
  readonly columns = input.required<readonly NeuImportColumn[]>();
  readonly label = input(this.es ? 'Importar datos' : 'Import data');
  readonly confirmLabel = input(this.es ? 'Importar' : 'Import');
  readonly disabled = input(false);
  readonly editable = input(false);
  readonly imported = output<readonly RecordRow[]>();
  protected readonly files = signal<readonly File[]>([]);
  protected readonly sheet = signal<readonly (readonly string[])[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  private generation = 0;
  protected readonly options = computed(() => [
    { label: this.es ? 'Sin asignar' : 'Unmapped', value: -1 },
    ...(this.sheet()[0] ?? []).map((name, value) => ({ label: value + 1 + ' · ' + name, value })),
  ]);
  protected readonly mapping = linkedSignal(() => {
    const headers = this.sheet()[0]?.map((h) => h.trim().toLowerCase()) ?? [];
    return this.columns().map((c) =>
      headers.findIndex((h) => h === c.key.toLowerCase() || h === c.label.toLowerCase()),
    );
  });
  protected readonly rowKey = (row: { id: number }) => row.id;
  protected readonly previewColumns = computed<
    NeuTableColumn<{ id: number; data: RecordRow }, string>[]
  >(() =>
    this.columns().map((col) => ({
      id: col.key,
      header: col.label,
      value: (row) => row.data[col.key],
    })),
  );

  private readonly edits = linkedSignal(() => {
    this.sheet();
    return new Map<number, string>();
  });

  protected readonly result = computed(() => {
    const edits = this.edits();
    let invalidCell: { row: number; column: number; label: string; value: string } | null = null;
    const columns = this.columns();
    const mapping = this.mapping();
    const rows: RecordRow[] = [];
    const used = mapping.filter((i) => i >= 0);
    let issue = '';
    let start = 0;
    if (!used.length || columns.some((c, i) => c.required && mapping[i] < 0)) {
      issue = this.es ? 'Asigna las columnas obligatorias.' : 'Map the required columns.';
    } else if (
      new Set(used).size !== used.length ||
      new Set(columns.map((c) => c.key)).size !== columns.length
    ) {
      issue = this.es ? 'Cada columna debe ser distinta.' : 'Use each column only once.';
    } else {
      for (const [index, raw] of this.sheet().entries()) {
        if (!index) continue;
        const row: Record<string, string> = Object.create(null);
        for (const [i, column] of columns.entries()) {
          const value =
            mapping[i] < 0 ? '' : (edits.get(index * 100 + mapping[i]) ?? raw[mapping[i]] ?? '');
          row[column.key] = value;
          if (!issue && mapping[i] >= 0) {
            const message =
              column.required && !value.trim()
                ? this.es
                  ? 'Campo obligatorio'
                  : 'Required'
                : column.validate?.(value);
            if (message) {
              invalidCell = { row: index, column: mapping[i], label: column.label, value };
              if (index > 5) start = index - 1;
              issue =
                (this.es ? 'Fila ' : 'Row ') + (index + 1) + ' · ' + column.label + ' · ' + message;
            }
          }
        }
        rows.push(row);
      }
    }
    const sample = rows.slice(start, start + 5).map((data, index) => ({ id: start + index, data }));
    return { rows, issue, start, sample, invalidCell };
  });

  protected readonly correction = linkedSignal(() => this.result().invalidCell?.value ?? '');
  protected correct(): void {
    const cell = this.result().invalidCell;
    if (!this.editable() || this.disabled() || !cell || this.correction() === cell.value) return;
    this.edits.update((previous) =>
      new Map(previous).set(cell.row * 100 + cell.column, this.correction()),
    );
  }

  protected map(index: number, value: number | null): void {
    this.mapping.update((current) => current.map((v, i) => (i === index ? (value ?? -1) : v)));
  }

  protected confirm(): void {
    const { issue, rows } = this.result();
    if (!issue && rows.length && !this.disabled()) this.imported.emit(rows);
  }

  protected reject(message: string): void {
    // The uploader retains its previous value on rejection. Invalidate any read in flight too.
    void this.load([]);
    this.error.set(message);
  }

  protected async load(files: readonly File[]): Promise<void> {
    const generation = ++this.generation;
    this.files.set(files);
    this.sheet.set([]);
    this.error.set('');
    const file = files[0];
    this.loading.set(!!file);
    if (!file) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw new RangeError();
      let rows: string[][];
      if (/\.xlsx$/i.test(file.name)) {
        const { readSheet } = await import('read-excel-file/browser');
        const sheet = await readSheet(file, 1);
        if (sheet.length > 5001 || sheet.some((row) => row.length > 100)) throw new RangeError();
        rows = sheet.map((row) =>
          row.map((cell) => (cell instanceof Date ? cell.toISOString() : String(cell ?? ''))),
        );
      } else {
        const content = await file.text();
        const header = content.split(/[\r\n]/, 1)[0].replace(/"(?:[^"]|"")*"/g, '');
        const delimiter = /\.tsv$/i.test(file.name)
          ? '\t'
          : header.split(';').length > header.split(',').length
            ? ';'
            : ',';
        rows = parseNeuDelimitedRows(content, delimiter, 5001, 100);
      }
      if (generation !== this.generation) return;
      if (
        rows.length < 2 ||
        !rows[0].some((h) => h.trim()) ||
        rows.some((r) => r.length !== rows[0].length)
      )
        throw new SyntaxError();
      this.sheet.set(rows);
    } catch (error) {
      if (generation !== this.generation) return;
      this.error.set(
        error instanceof RangeError
          ? this.es
            ? 'Máximo 2 MB, 5000 filas y 100 columnas.'
            : 'Limit of 2 MB, 5000 rows and 100 columns.'
          : this.es
            ? 'Revisa el formato, la cabecera y las filas del archivo.'
            : 'Check the file format, header and rows.',
      );
    } finally {
      if (generation === this.generation) this.loading.set(false);
    }
  }
}
