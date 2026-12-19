import {
  Component,
  ElementRef,
  DestroyRef,
  effect,
  TemplateRef,
  ViewEncapsulation,
  computed,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ChunkTransfer } from './chunk-transfer';
import type { NeuChunkTransport } from './neu-uploader.types';
import { NgTemplateOutlet } from '@angular/common';
import type { FormValueControl, ValidationError } from '@angular/forms/signals';
import { NeuButtonComponent } from '@neural-ui/core/button';
import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
import {
  InternalNeuIconOutletComponent,
  neuSemanticIconText,
} from '@neural-ui/core/icon-outlet-internal';
import { neuIconUpload as iconUpload } from '@neural-ui/core/internal';
import { NeuProgressBarComponent } from '@neural-ui/core/progress-bar';
import { NeuIdGenerator } from '@neural-ui/core/internal';
import type {
  NeuUploaderError,
  NeuUploaderFileItem,
  NeuUploaderFileStatus,
  NeuUploaderSize,
} from './neu-uploader.types';

export type {
  NeuUploaderError,
  NeuUploaderFileItem,
  NeuUploaderFileStatus,
  NeuUploaderSize,
} from './neu-uploader.types';

const FILE_STATUS_LABELS: Record<'en' | 'es', Record<NeuUploaderFileStatus, string>> = {
  en: {
    idle: 'Selected',
    paused: 'Paused',
    uploading: 'Uploading',
    success: 'Uploaded',
    error: 'Error',
  },
  es: {
    idle: 'Seleccionado',
    paused: 'En pausa',
    uploading: 'Subiendo',
    success: 'Subido',
    error: 'Error',
  },
};

@Component({
  selector: 'neu-uploader',
  imports: [
    NgTemplateOutlet,
    NeuButtonComponent,
    NeuProgressBarComponent,
    InternalNeuIconOutletComponent,
  ],
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'neu-uploader-host',
    '[class.neu-uploader-host--sm]': 'size() === "sm"',
    '[class.neu-uploader-host--lg]': 'size() === "lg"',
    '[hidden]': 'hidden()',
    '(focusin)': 'onBoundaryFocusIn()',
    '(focusout)': 'onBoundaryFocusOut($event)',
  },
  template: `
    @if (label()) {
      <label class="neu-uploader__label" [for]="inputId()">{{ label() }}</label>
    }

    <input
      #fileInput
      class="neu-uploader__native-input"
      [id]="inputId()"
      type="file"
      [attr.accept]="accept() || null"
      [attr.multiple]="multiple() ? '' : null"
      [disabled]="isInteractionBlocked()"
      [attr.aria-label]="label() ? null : chooseLabel()"
      [attr.aria-describedby]="describedBy()"
      [attr.aria-invalid]="hasError() ? 'true' : null"
      (change)="onNativeInputChange($event)"
    />

    <div
      class="neu-uploader"
      [class.neu-uploader--disabled]="isInteractionBlocked()"
      [class.neu-uploader--drag-over]="isDragOver()"
      [class.neu-uploader--error]="hasError()"
      [class.neu-uploader--has-files]="fileItems().length > 0"
      [class.neu-uploader--picker-only]="!dropzone()"
    >
      @if (dropzone()) {
        <div
          class="neu-uploader__dropzone"
          role="button"
          [attr.tabindex]="isInteractionBlocked() ? -1 : 0"
          [attr.aria-disabled]="isInteractionBlocked() ? 'true' : null"
          [attr.aria-label]="dropzoneName()"
          [attr.aria-describedby]="describedBy()"
          (click)="openFilePicker()"
          (keydown.enter)="onDropzoneKey($event)"
          (keydown.space)="onDropzoneKey($event)"
          (dragover)="onDragOver($event)"
          (dragleave)="onDragLeave($event)"
          (drop)="onDrop($event)"
        >
          <div class="neu-uploader__empty-icon" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          </div>

          <div class="neu-uploader__copy">
            @if (headlineText() && headlineText() !== chooseLabel()) {
              <p class="neu-uploader__headline">{{ headlineText() }}</p>
            }
            <p class="neu-uploader__description">{{ descriptionText() }}</p>
          </div>
        </div>
        <div class="neu-uploader__actions">
          <button
            neu-button
            type="button"
            tone="brand"
            variant="solid"
            size="sm"
            [disabled]="isInteractionBlocked()"
            (click)="openFilePicker(); $event.stopPropagation()"
          >
            {{ chooseLabel() }}
          </button>
          @if (fileItems().length > 0) {
            <button
              neu-button
              type="button"
              tone="brand"
              variant="outline"
              size="sm"
              [disabled]="isInteractionBlocked()"
              (click)="clearFiles($event)"
            >
              {{ clearLabel() }}
            </button>
          }
        </div>
      } @else {
        <button
          neu-button
          type="button"
          tone="brand"
          variant="solid"
          size="sm"
          class="neu-uploader__picker-trigger"
          [disabled]="isInteractionBlocked()"
          [ariaLabel]="pickerButtonAriaLabel() ?? ''"
          [attr.aria-describedby]="describedBy()"
          (click)="openFilePicker()"
        >
          <neu-icon-outlet
            [icon]="iconUpload"
            [fallbackText]="iconFallbackText(iconUpload)"
            size="1em"
            aria-hidden="true"
          />
          @if (showPickerText() && chooseLabel()) {
            {{ chooseLabel() }}
          }
        </button>
      }

      @if (shouldShowProgress()) {
        <div class="neu-uploader__progress">
          <neu-progress-bar
            [value]="progress() ?? 0"
            [label]="progressLabel()"
            [showValue]="true"
            size="sm"
          />
        </div>
      }

      @if (fileItems().length > 0) {
        <div class="neu-uploader__summary">
          <span>{{ summaryText() }}</span>
          @if (maxFiles() !== null) {
            <span>{{ fileItems().length }}/{{ maxFiles() }}</span>
          }
        </div>

        <ul class="neu-uploader__list" [attr.aria-label]="listAriaLabel()">
          @for (item of fileItems(); track item.id) {
            <li class="neu-uploader__item neu-uploader__item--{{ item.status }}">
              @if (previewTemplate()) {
                <ng-container
                  [ngTemplateOutlet]="previewTemplate()"
                  [ngTemplateOutletContext]="{ $implicit: item, item: item }"
                />
              }
              <div class="neu-uploader__item-main">
                <span class="neu-uploader__item-name">{{ item.name }}</span>
                <span class="neu-uploader__item-meta">
                  {{ formatBytes(item.size) }} · {{ fileStatusLabels[item.status] }}
                  @if (item.error) {
                    · {{ item.error }}
                  }
                </span>
                @if (item.progress !== null) {
                  <neu-progress-bar
                    [value]="item.progress"
                    [label]="item.name"
                    [showValue]="true"
                    size="sm"
                  />
                }
              </div>
              @if (uploadChunk() && (item.status === 'uploading' || item.status === 'paused')) {
                <button
                  type="button"
                  neu-button
                  size="sm"
                  variant="outline"
                  [disabled]="isInteractionBlocked()"
                  [ariaLabel]="
                    (item.status === 'paused' ? resumeLabel() : pauseLabel()) + ' ' + item.name
                  "
                  (click)="toggleTransfer(item, $event)"
                >
                  {{ item.status === 'paused' ? resumeLabel() : pauseLabel() }}
                </button>
              }
              @if (item.status === 'error') {
                <button
                  class="neu-uploader__retry"
                  type="button"
                  [disabled]="isInteractionBlocked()"
                  [attr.aria-label]="retryAriaLabel() + ' ' + item.name"
                  (click)="retryFile(item.id, $event)"
                >
                  {{ retryLabel() }}
                </button>
              }
              <button
                class="neu-uploader__remove"
                type="button"
                [disabled]="isInteractionBlocked()"
                [attr.aria-label]="removeAriaLabel() + ' ' + item.name"
                (click)="removeFile(item.id, $event)"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </li>
          }
        </ul>
      }
    </div>

    @if (hasError()) {
      <p class="neu-uploader__error" [id]="inputId() + '-error'" role="alert">
        {{ displayErrorMessage() }}
      </p>
    } @else if (hint()) {
      <p class="neu-uploader__hint" [id]="inputId() + '-hint'">{{ hint() }}</p>
    }
  `,
  styleUrl: './neu-uploader.component.scss',
})
export class NeuUploaderComponent implements FormValueControl<readonly File[]> {
  protected readonly iconFallbackText = neuSemanticIconText;
  protected readonly iconUpload = iconUpload;
  readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');
  readonly value = model<readonly File[]>([]);

  label = input<string>('');
  hint = input<string>('');
  errorMessage = input<string>('');
  placeholder = input<string>('Drag files here or select them from your device.');
  pickerDescription = input<string>('Use the button below to choose files from your device.');
  dropzoneLabel = input<string>('Drop files here to add them');
  chooseLabel = input<string>('Choose files');
  clearLabel = input<string>('Clear');
  progressLabel = input<string>('Upload in progress');
  showPickerText = input<boolean>(false);
  showProgress = input<boolean>(true);
  listAriaLabel = input<string>('Selected files');
  removeAriaLabel = input<string>('Remove file');
  acceptedTypesLabel = input<string>('Allowed types');
  maxFileSizeTextLabel = input<string>('Max size');
  fileCountSingularLabel = input<string>('file');
  fileCountPluralLabel = input<string>('files');
  emptySelectionMessage = input<string>('No file was selected.');
  invalidTypeMessage = input<string>('File {{fileName}} does not match the allowed file types.');
  maxFileSizeMessage = input<string>('File {{fileName}} exceeds the allowed maximum size.');
  duplicateFileMessage = input<string>('File {{fileName}} has already been selected.');
  maxFilesMessage = input<string>('You can only select up to {{maxFiles}} files.');
  accept = input<string>('');
  multiple = input<boolean>(true);
  dropzone = input<boolean>(true);
  readonly disabled = input<boolean>(false);
  readonly readonly = input<boolean>(false);
  hidden = input(false);
  invalid = input(false);
  pending = input(false);
  touched = input(false);
  dirty = input(false);
  required = input(false);
  errors = input<readonly ValidationError.WithOptionalFieldTree[]>([]);
  size = input<NeuUploaderSize>('md');
  maxFiles = input<number | null>(null);
  maxFileSize = input<number | null>(null);
  progress = input<number | null>(null);
  fileStates = input<
    Record<string, { status?: NeuUploaderFileStatus; progress?: number | null; error?: string }>
  >({});
  previewTemplate = input<TemplateRef<{
    $implicit: NeuUploaderFileItem;
    item: NeuUploaderFileItem;
  }> | null>(null);
  retryLabel = input<string>('Retry');
  retryAriaLabel = input<string>('Retry upload for');

  readonly filesSelected = output<readonly File[]>();
  readonly fileRemoved = output<File>();
  readonly uploadChunk = input<NeuChunkTransport>();
  readonly chunkSize = input(1024 * 1024);
  readonly pauseLabel = input(
    inject(NEURAL_LOCALE).toLowerCase().startsWith('es') ? 'Pausar' : 'Pause',
  );
  readonly resumeLabel = input(
    inject(NEURAL_LOCALE).toLowerCase().startsWith('es') ? 'Reanudar' : 'Resume',
  );
  readonly uploaded = output<File>();
  private readonly transfers = new Map<File, ChunkTransfer>();

  constructor() {
    effect(() => this.reconcileTransfers(this.value() ?? []));
    inject(DestroyRef).onDestroy(() => this.reconcileTransfers([]));
  }
  private reconcileTransfers(files: readonly File[]): void {
    for (const [file, transfer] of this.transfers) {
      if (!files.includes(file)) {
        transfer.pause();
        this.transfers.delete(file);
      }
    }
  }
  protected toggleTransfer(item: NeuUploaderFileItem, event: Event): void {
    event.stopPropagation();
    if (this.isInteractionBlocked()) return;
    const transfer = this.transfers.get(item.file);
    if (item.status === 'paused') void transfer?.resume();
    else transfer?.pause();
  }
  readonly fileRetry = output<NeuUploaderFileItem>();
  readonly filesRejected = output<NeuUploaderError[]>();
  readonly cleared = output<void>();
  readonly touch = output<void>();

  readonly inputId = input<string>(inject(NeuIdGenerator).getId('neu-uploader-'));

  protected readonly fileStatusLabels =
    FILE_STATUS_LABELS[/^es(?:-|$)/i.test(inject(NEURAL_LOCALE)) ? 'es' : 'en'];
  protected readonly isDragOver = signal(false);
  protected readonly internalErrors = linkedSignal<readonly File[], readonly NeuUploaderError[]>({
    source: () => this.value(),
    computation: () => [],
  });
  private readonly internalFileStates = linkedSignal<
    readonly File[],
    Record<string, { status?: NeuUploaderFileStatus; progress?: number | null; error?: string }>
  >({
    source: () => this.value(),
    computation: () => ({}),
  });
  private readonly fileIds = new WeakMap<File, string>();
  private nextFileId = 0;
  private touchSent = false;

  readonly isDisabledFinal = computed(() => this.disabled());
  readonly isInteractionBlocked = computed(() => this.disabled() || this.readonly());
  protected readonly fileItems = computed<readonly NeuUploaderFileItem[]>(() =>
    (this.value() ?? []).map((file) => this.withExternalState(this.toItem(file))),
  );
  readonly hasError = computed(
    () => this.invalid() || this.errors().length > 0 || !!this.displayErrorMessage(),
  );
  readonly shouldShowProgress = computed(() => this.showProgress() && this.progress() !== null);
  readonly pickerButtonAriaLabel = computed(() =>
    this.showPickerText() && this.chooseLabel() ? null : this.chooseLabel(),
  );
  readonly describedBy = computed(() => {
    if (this.hasError()) {
      return `${this.inputId()}-error`;
    }
    return this.hint() ? `${this.inputId()}-hint` : null;
  });
  readonly headlineText = computed(() =>
    this.isDragOver() && this.dropzone() ? this.dropzoneLabel() : this.chooseLabel(),
  );
  readonly descriptionText = computed(() => {
    const parts: string[] = [this.dropzone() ? this.placeholder() : this.pickerDescription()];
    if (this.accept()) {
      parts.push(`${this.acceptedTypesLabel()}: ${this.accept()}`);
    }
    if (this.maxFileSize() !== null) {
      parts.push(`${this.maxFileSizeTextLabel()}: ${this.formatBytes(this.maxFileSize() ?? 0)}`);
    }
    return parts.join(' · ');
  });
  protected readonly dropzoneName = computed(() => {
    const label = this.dropzoneLabel();
    const text = this.descriptionText();
    return !text || label.includes(text) ? label : [label, text].filter(Boolean).join(': ');
  });
  readonly summaryText = computed(() => {
    const totalSize = this.fileItems().reduce((acc, item) => acc + item.size, 0);
    const fileCount = this.fileItems().length;
    return `${fileCount} ${fileCount === 1 ? this.fileCountSingularLabel() : this.fileCountPluralLabel()} · ${this.formatBytes(totalSize)}`;
  });
  readonly displayErrorMessage = computed(() => {
    if (this.errorMessage()) {
      return this.errorMessage();
    }
    const [first] = this.internalErrors();
    return first?.message ?? '';
  });

  openFilePicker(): void {
    if (this.isInteractionBlocked()) {
      return;
    }
    this.fileInput().nativeElement.click();
  }

  onDropzoneKey(event: Event): void {
    if (this.isInteractionBlocked()) return;
    event.preventDefault();
    this.openFilePicker();
  }

  onBoundaryFocusIn(): void {
    if (!this.disabled()) this.touchSent = false;
  }

  onBoundaryFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (next && (event.currentTarget as HTMLElement).contains(next)) return;
    this.markTouched();
  }

  focus(options?: FocusOptions): void {
    if (this.disabled()) return;
    const selector = this.dropzone() ? '.neu-uploader__dropzone' : '.neu-uploader__picker-trigger';
    this.fileInput()
      .nativeElement.closest('neu-uploader')
      ?.querySelector<HTMLElement>(selector)
      ?.focus(options);
  }

  reset(): void {
    this.isDragOver.set(false);
    this.internalErrors.set([]);
    this.internalFileStates.set({});
    this.fileInput().nativeElement.value = '';
    this.touchSent = false;
  }

  onNativeInputChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.consumeFiles(input.files);
    input.value = '';
  }

  onDragOver(event: DragEvent): void {
    if (!this.dropzone() || this.isInteractionBlocked()) {
      return;
    }
    event.preventDefault();
    this.isDragOver.set(true);
  }

  onDragLeave(event: DragEvent): void {
    if (!this.dropzone()) {
      return;
    }
    event.preventDefault();
    this.isDragOver.set(false);
  }

  onDrop(event: DragEvent): void {
    if (!this.dropzone() || this.isInteractionBlocked()) {
      return;
    }
    event.preventDefault();
    this.isDragOver.set(false);
    this.consumeFiles(event.dataTransfer?.files ?? null);
  }

  removeFile(id: string, event?: Event): void {
    event?.stopPropagation();
    if (this.isInteractionBlocked()) return;
    const current = this.fileItems();
    const match = current.find((item) => item.id === id);
    if (!match) {
      return;
    }

    const next = this.value().filter((file) => file !== match.file);
    this.internalErrors.set([]);
    this.reconcileTransfers(next);
    this.value.set(next);
    this.removeInternalState(id);
    this.fileRemoved.emit(match.file);
    this.markTouched();
  }

  retryFile(id: string, event?: Event): void {
    event?.stopPropagation();
    if (this.isInteractionBlocked()) return;
    const item = this.fileItems().find((current) => current.id === id);
    if (!item) return;
    this.setFileState(id, { status: 'uploading', error: undefined });
    void this.transfers.get(item.file)?.resume();
    this.fileRetry.emit(item);
    this.markTouched();
  }

  setFileState(
    id: string,
    state: { status?: NeuUploaderFileStatus; progress?: number | null; error?: string },
  ): void {
    this.internalFileStates.update((states) => ({
      ...states,
      [id]: { ...(states[id] ?? {}), ...state },
    }));
  }

  clearFiles(event?: Event): void {
    event?.stopPropagation();
    if (this.isInteractionBlocked() || this.value().length === 0) return;
    this.reconcileTransfers([]);
    this.value.set([]);
    this.internalErrors.set([]);
    this.internalFileStates.set({});
    this.fileInput().nativeElement.value = '';
    this.cleared.emit();
    this.markTouched();
  }

  formatBytes(bytes: number): string {
    if (bytes === 0) {
      return '0 B';
    }

    const units = ['B', 'KB', 'MB', 'GB'];
    const base = 1024;
    const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(base)), units.length - 1);
    const size = bytes / Math.pow(base, exponent);
    return `${size.toFixed(size >= 10 || exponent === 0 ? 0 : 1)} ${units[exponent]}`;
  }

  private consumeFiles(list: FileList | null): void {
    if (this.isInteractionBlocked()) return;
    if (!list || list.length === 0) {
      this.reportErrors([
        {
          code: 'empty-selection',
          message: this.emptySelectionMessage(),
        },
      ]);
      return;
    }

    const incoming = Array.from(list);
    const current = this.value();
    const nextFiles = this.multiple() ? [...current] : [];
    const errors: NeuUploaderError[] = [];
    const accepted: File[] = [];

    for (const file of incoming) {
      if (!this.isAcceptedType(file)) {
        errors.push({
          code: 'accept',
          file,
          message: this.interpolate(this.invalidTypeMessage(), { fileName: file.name }),
        });
        continue;
      }

      if (this.maxFileSize() !== null && file.size > (this.maxFileSize() ?? 0)) {
        errors.push({
          code: 'max-file-size',
          file,
          message: this.interpolate(this.maxFileSizeMessage(), { fileName: file.name }),
        });
        continue;
      }

      if (nextFiles.includes(file)) {
        errors.push({
          code: 'duplicate',
          file,
          message: this.interpolate(this.duplicateFileMessage(), { fileName: file.name }),
        });
        continue;
      }

      if (this.maxFiles() !== null && nextFiles.length >= (this.maxFiles() ?? 0)) {
        errors.push({
          code: 'max-files',
          file,
          message: this.interpolate(this.maxFilesMessage(), {
            maxFiles: String(this.maxFiles() ?? 0),
          }),
        });
        continue;
      }

      nextFiles.push(file);
      accepted.push(file);

      if (!this.multiple()) {
        break;
      }
    }

    this.internalErrors.set(errors);
    if (accepted.length > 0) {
      this.reconcileTransfers(nextFiles);
      this.value.set([...nextFiles]);
      const upload = this.uploadChunk();
      if (upload) {
        const size =
          Number.isSafeInteger(this.chunkSize()) && this.chunkSize() > 0
            ? this.chunkSize()
            : 1024 * 1024;
        for (const file of accepted) {
          const transfer = new ChunkTransfer(file, size, upload, () => this.uploaded.emit(file));
          this.transfers.set(file, transfer);
          void transfer.resume();
        }
      }
      this.filesSelected.emit(accepted);
      this.markTouched();
    }

    if (errors.length > 0) {
      this.filesRejected.emit(errors);
    }
  }

  private toItem(file: File): NeuUploaderFileItem {
    return {
      id: this.fileId(file),
      file,
      name: file.name,
      size: file.size,
      type: file.type,
      progress: this.progress(),
      status: this.progress() !== null ? 'uploading' : 'idle',
    };
  }

  private withExternalState(item: NeuUploaderFileItem): NeuUploaderFileItem {
    return {
      ...item,
      ...(this.internalFileStates()[item.id] ?? {}),
      ...(this.fileStates()[item.id] ?? {}),
      ...this.transfers.get(item.file)?.state(),
    };
  }

  private fileId(file: File): string {
    const existing = this.fileIds.get(file);
    if (existing) return existing;
    const id = `neu-file-${++this.nextFileId}`;
    this.fileIds.set(file, id);
    return id;
  }

  private reportErrors(errors: NeuUploaderError[]): void {
    this.internalErrors.set(errors);
    this.filesRejected.emit(errors);
    this.markTouched();
  }

  private removeInternalState(id: string): void {
    this.internalFileStates.update((states) => {
      const { [id]: _removed, ...remaining } = states;
      return remaining;
    });
  }

  private markTouched(): void {
    if (this.touchSent) return;
    this.touchSent = true;
    this.touch.emit();
  }

  private interpolate(template: string, values: Record<string, string>): string {
    return Object.entries(values).reduce(
      (result, [key, value]) => result.replaceAll(`{{${key}}}`, () => value),
      template,
    );
  }

  private isAcceptedType(file: File): boolean {
    const accept = this.accept().trim();
    if (!accept) {
      return true;
    }

    const acceptedTypes = accept
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);

    const fileName = file.name.toLowerCase();
    const mimeType = file.type.toLowerCase();

    return acceptedTypes.some((rule) => {
      if (rule.startsWith('.')) {
        return fileName.endsWith(rule);
      }

      if (rule.endsWith('/*')) {
        const prefix = rule.slice(0, -1);
        return mimeType.startsWith(prefix);
      }

      return mimeType === rule;
    });
  }
}
