import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  model,
  output,
  viewChild,
} from '@angular/core';
import type { FormValueControl, ValidationError } from '@angular/forms/signals';
import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
import { NeuDateInputComponent } from './neu-date-input.component';
import type { LocalDateTime, LocalDateTimeRange } from './neu-date-value';

function withSeconds(value: LocalDateTime): string {
  return value.length === 16 ? `${value}:00` : value;
}

/** A date and time range composed from two Neural date inputs. */
@Component({
  selector: 'neu-date-time-range-input',
  imports: [NeuDateInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[hidden]': 'hidden()' },
  template: `
    <fieldset>
      <legend>{{ label() || (spanish() ? 'Intervalo de fecha y hora' : 'Date and time range') }}</legend>
      <div class="fields">
        <neu-date-input
          #startControl
          mode="datetime"
          [label]="startLabel() || (spanish() ? 'Inicio' : 'Start')"
          [value]="draft().start"
          [min]="earliest()"
          [max]="latest()"
          [step]="step()"
          [locale]="effectiveLocale()"
          [floatingLabel]="floatingLabel()"
          [required]="required()"
          [readonly]="readonly()"
          [disabled]="disabled()"
          [pending]="pending()"
          [invalid]="startOutside()"
          [errorMessage]="startOutside() ? boundaryMessage() : ''"
          (valueChange)="edit('start', $event)"
          (touch)="touch.emit()"
        />
        <neu-date-input
          #endControl
          mode="datetime"
          [label]="endLabel() || (spanish() ? 'Fin' : 'End')"
          [value]="draft().end"
          [min]="earliest()"
          [max]="latest()"
          [step]="step()"
          [locale]="effectiveLocale()"
          [floatingLabel]="floatingLabel()"
          [required]="required()"
          [readonly]="readonly()"
          [disabled]="disabled()"
          [pending]="pending()"
          [invalid]="invalid() || reversed() || endOutside()"
          [errorMessage]="rangeError()"
          (valueChange)="edit('end', $event)"
          (touch)="touch.emit()"
        />
      </div>
    </fieldset>
  `,
  styles: `
    :host { display: block; min-inline-size: 0; }
    :host([hidden]) { display: none; }
    fieldset { min-inline-size: 0; border: 0; margin: 0; padding: 0; }
    legend {
      margin-block-end: var(--neu-space-3);
      padding: 0;
      font-weight: 600;
      color: var(--neu-text);
    }
    .fields {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
      gap: var(--neu-space-4);
    }
  `,
})
export class NeuDateTimeRangeInputComponent implements FormValueControl<LocalDateTimeRange> {
  readonly value = model<LocalDateTimeRange>({ start: null, end: null });
  readonly label = input('');
  readonly startLabel = input('');
  readonly endLabel = input('');
  readonly earliest = input<LocalDateTime>();
  readonly latest = input<LocalDateTime>();
  readonly step = input(1);
  readonly locale = input<string | null>(null);
  readonly floatingLabel = input(false);
  readonly required = input(false);
  readonly readonly = input(false);
  readonly disabled = input(false);
  readonly hidden = input(false);
  readonly pending = input(false);
  readonly invalid = input(false);
  readonly errors = input<readonly ValidationError.WithOptionalFieldTree[]>([]);
  readonly errorMessage = input('');
  readonly touch = output<void>();

  private readonly defaultLocale = inject(NEURAL_LOCALE);
  private readonly startControl = viewChild<NeuDateInputComponent<'datetime'>>('startControl');
  private readonly endControl = viewChild<NeuDateInputComponent<'datetime'>>('endControl');
  protected readonly effectiveLocale = computed(() => this.locale() ?? this.defaultLocale);
  protected readonly spanish = computed(() => this.effectiveLocale().toLowerCase().startsWith('es'));
  protected readonly draft = linkedSignal(() => this.value());
  protected readonly reversed = computed(() => {
    const { start, end } = this.draft();
    return start !== null && end !== null && withSeconds(start) > withSeconds(end);
  });
  protected readonly startOutside = computed(() => this.outsideLimits(this.draft().start));
  protected readonly endOutside = computed(() => this.outsideLimits(this.draft().end));
  protected readonly boundaryMessage = computed(() => this.spanish()
    ? 'La fecha y hora están fuera del intervalo permitido.'
    : 'The date and time are outside the allowed range.');
  protected readonly rangeError = computed(() => {
    if (this.endOutside()) return this.boundaryMessage();
    if (this.reversed()) {
      return this.spanish()
        ? 'El fin no puede ser anterior al inicio.'
        : 'The end cannot be before the start.';
    }
    return this.errorMessage() || this.errors().find((error) => error.message)?.message || '';
  });

  focus(options?: FocusOptions): void {
    this.startControl()?.focus(options);
  }

  reset(): void {
    this.draft.set(this.value());
    this.startControl()?.reset();
    this.endControl()?.reset();
  }

  protected edit(endpoint: keyof LocalDateTimeRange, value: LocalDateTime | null): void {
    const next = { ...this.draft(), [endpoint]: value };
    this.draft.set(next);
    if (this.reversed() || this.startOutside() || this.endOutside()) return;
    const current = this.value();
    if (next.start !== current.start || next.end !== current.end) this.value.set(next);
  }

  private outsideLimits(value: LocalDateTime | null): boolean {
    if (value === null) return false;
    const earliest = this.earliest();
    const latest = this.latest();
    const comparable = withSeconds(value);
    return (earliest !== undefined && comparable < withSeconds(earliest)) ||
      (latest !== undefined && comparable > withSeconds(latest));
  }
}
