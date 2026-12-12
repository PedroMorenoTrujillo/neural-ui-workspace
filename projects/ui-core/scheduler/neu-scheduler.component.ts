import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  Directive,
  inject,
  Injector,
  input,
  output,
  signal,
  TemplateRef,
  viewChild,
  type ElementRef,
} from '@angular/core';
import { NeuButtonComponent } from '@neural-ui/core/button';
import { isLocalDateTime, isLocalTime, NeuDateInputComponent } from '@neural-ui/core/date-input';
import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
import { NeuInputComponent } from '@neural-ui/core/input';
import { NeuNumberInputComponent, type NeuNumberInputFormatOptions } from '@neural-ui/core/number-input';
import { NeuSelectComponent } from '@neural-ui/core/select';
import {
  MAX_SERIES_DURATION_MINUTES,
  expandSchedulerSeries,
  type NeuSchedulerSeries,
  type NeuSchedulerSeriesProposal,
  type SchedulerSeriesSlot,
} from './neu-scheduler-series';
import { MINUTE, addDays, civilDate, clockFor, instantsFor, localMinute, validCivilMinute } from './neu-scheduler-time';

export type NeuSchedulerView = 'day' | 'week';

export interface NeuSchedulerEvent {
  readonly id: string;
  readonly title: string;
  /** UTC instant in milliseconds since the Unix epoch. */
  readonly start: number;
  /** UTC instant in milliseconds since the Unix epoch. End is exclusive. */
  readonly end: number;
}

/** Value exposed by `let-item` in the projected appointment template. */
export interface NeuSchedulerItemContext {
  readonly event: NeuSchedulerEvent;
  /** Civil date of the rendered day in the Scheduler time zone. */
  readonly date: string;
  /** Localized time range for display. */
  readonly timeLabel: string;
  readonly seriesId: string | null;
  /** Original recurrence date in the series time zone, when this is a recurring appointment. */
  readonly occurrenceDate: string | null;
  /** Pass the activating event to keep focus restoration on the custom action. */
  readonly edit: ((event: Event) => void) | null;
}

@Directive({ selector: 'ng-template[neuSchedulerItem]', standalone: true })
export class NeuSchedulerItemDirective {
  readonly templateRef = inject<TemplateRef<{ readonly $implicit: NeuSchedulerItemContext }>>(TemplateRef);

  static ngTemplateContextGuard(
    _directive: NeuSchedulerItemDirective, context: unknown,
  ): context is { readonly $implicit: NeuSchedulerItemContext } {
    return true;
  }
}

export type NeuSchedulerEventProposal =
  | { readonly kind: 'create'; readonly event: Omit<NeuSchedulerEvent, 'id'> }
  | { readonly kind: 'update'; readonly id: string; readonly event: Omit<NeuSchedulerEvent, 'id'> };

interface Draft {
  readonly id: string | null;
  readonly originalStart: number | null;
  readonly occurrence: (SchedulerSeriesSlot & { readonly event: NeuSchedulerEvent }) | null;
  readonly scope: 'occurrence' | 'series';
  readonly title: string;
  readonly start: string;
  readonly duration: number | null;
}

const LABELS = {
  en: {
    previous: 'Previous', next: 'Next', day: 'Day', week: 'Week',
    add: 'Add appointment', empty: 'No appointments', edit: 'Edit', title: 'Title',
    start: 'Start date and time', duration: 'Duration in minutes', save: 'Save appointment',
    cancel: 'Close editor', gap: 'This time does not exist in the selected time zone.',
    overlap: 'This time occurs twice. Changing the time uses the first occurrence.',
    scope: 'Edit', occurrence: 'This appointment', series: 'Whole series', repeat: 'Weekly series',
    skip: 'Skip this appointment', seriesTime: 'Recurring time',
    invalidZone: 'Configure a valid time zone to display appointments.',
  },
  es: {
    previous: 'Anterior', next: 'Siguiente', day: 'Día', week: 'Semana',
    add: 'Añadir cita', empty: 'Sin citas', edit: 'Editar', title: 'Título',
    start: 'Fecha y hora de inicio', duration: 'Duración en minutos', save: 'Guardar cita',
    cancel: 'Cerrar editor', gap: 'Esta hora no existe en la zona horaria seleccionada.',
    overlap: 'Esta hora ocurre dos veces. Si cambias la hora se usa la primera ocurrencia.',
    scope: 'Editar', occurrence: 'Esta cita', series: 'Toda la serie', repeat: 'Serie semanal',
    skip: 'Omitir esta cita', seriesTime: 'Hora habitual',
    invalidZone: 'Configura una zona horaria válida para mostrar las citas.',
  },
};

@Component({
  selector: 'neu-scheduler',
  imports: [NgTemplateOutlet, NeuButtonComponent, NeuDateInputComponent, NeuInputComponent, NeuNumberInputComponent, NeuSelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './neu-scheduler.component.html',
  styles: `
    :host { display: grid; gap: 1rem; }
    .neu-scheduler__toolbar, .neu-scheduler__actions {
      display: flex; flex-wrap: wrap; align-items: end; gap: .75rem;
    }
    .neu-scheduler__editor {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
      align-items: start;
      gap: var(--neu-space-4, 1rem);
    }
    .neu-scheduler__day, .neu-scheduler__editor {
      min-inline-size: 0; border: 1px solid var(--neu-border, currentColor);
      border-radius: .5rem; padding: .75rem;
    }
    .neu-scheduler__day h3 { margin-block-start: 0; }
    .neu-scheduler__day ul { display: grid; gap: .5rem; padding-inline-start: 1.5rem; }
    .neu-scheduler__day button { margin-inline-start: .5rem; }
    .neu-scheduler__actions, .neu-scheduler__notice { grid-column: 1 / -1; }
  `,
})
export class NeuSchedulerComponent {
  readonly date = input.required<string>();
  readonly timeZone = input('UTC');
  readonly view = input<NeuSchedulerView>('week');
  readonly events = input<readonly NeuSchedulerEvent[]>([]);
  /** Application-owned weekly series and their exceptions and overrides. */
  readonly series = input<readonly NeuSchedulerSeries[]>([]);
  readonly readonly = input(false);

  readonly dateChange = output<string>();
  readonly viewChange = output<NeuSchedulerView>();
  readonly eventChange = output<NeuSchedulerEventProposal>();
  /** Proposes an edit or exception without mutating the series input. */
  readonly seriesChange = output<NeuSchedulerSeriesProposal>();

  private readonly locale = inject(NEURAL_LOCALE);
  private readonly injector = inject(Injector);
  /* v8 ignore start -- Angular generates the viewQuery factory; editor focus is tested. */
  private readonly titleInput = viewChild(NeuInputComponent);
  /* v8 ignore stop */
  private readonly previousButton = viewChild.required<ElementRef<HTMLButtonElement>>('previousButton');
  /* v8 ignore start -- Angular generates the contentQueries factory; item projection is tested. */
  protected readonly itemTemplate = contentChild(NeuSchedulerItemDirective);
  /* v8 ignore stop */
  private opener?: HTMLElement;
  protected readonly labels = /^es(?:-|$)/i.test(this.locale) ? LABELS.es : LABELS.en;
  protected readonly scopeOptions = [
    { value: 'occurrence', label: this.labels.occurrence },
    { value: 'series', label: this.labels.series },
  ];
  protected readonly durationFormat: NeuNumberInputFormatOptions = {
    locale: this.locale,
    maximumFractionDigits: 6,
    useGrouping: false,
  };
  protected readonly startTextValid = signal(true);
  protected readonly durationTextValid = signal(true);
  protected readonly clock = computed(() => {
    try {
      return clockFor(this.timeZone());
    } catch (error) {
      if (error instanceof RangeError) return null;
      throw error;
    }
  });
  protected readonly draft = signal<Draft | null>(null);
  protected readonly maxSeriesDuration = MAX_SERIES_DURATION_MINUTES;
  protected readonly draftZone = computed(() => {
    const form = this.draft();
    return form?.scope === 'series' && form.occurrence ? form.occurrence.series.timeZone : this.timeZone();
  });
  protected readonly starts = computed(() => {
    const draft = this.draft();
    const clock = this.clock();
    return clock && draft?.start && draft.scope === 'occurrence' ? instantsFor(clock, draft.start) : [];
  });
  protected readonly validStart = computed(() => {
    const draft = this.draft();
    return draft?.scope === 'series' ? validCivilMinute(draft.start) : this.starts().length > 0;
  });
  protected readonly startDateTime = computed(() => {
    const start = this.draft()?.start;
    return isLocalDateTime(start) ? start : null;
  });
  protected readonly seriesTime = computed(() => {
    const time = this.draft()?.start.slice(11);
    return isLocalTime(time) ? time : null;
  });
  protected readonly canSave = computed(() => {
    const draft = this.draft();
    return !!this.clock() && !!draft?.title.trim() && this.startTextValid() && this.validStart() &&
      this.durationTextValid() && draft.duration !== null && Number.isFinite(draft.duration) &&
      draft.duration >= 1 && (draft.scope !== 'series' || draft.duration <= MAX_SERIES_DURATION_MINUTES);
  });
  protected readonly days = computed(() => {
    const anchor = this.date();
    const clock = this.clock();
    if (!clock || !civilDate(anchor)) return [];
    const dateLabel = new Intl.DateTimeFormat(this.locale, { dateStyle: 'full', timeZone: 'UTC' });
    const timeLabel = new Intl.DateTimeFormat(this.locale, {
      timeZone: this.timeZone(), hour: 'numeric', minute: '2-digit', timeZoneName: 'shortOffset',
    });
    const visibleDays = Array.from({ length: this.view() === 'day' ? 1 : 7 }, (_, index) =>
      addDays(anchor, index)).filter(civilDate);
    const lastDay = visibleDays.at(-1) ?? anchor;
    const editable = !this.readonly();
    const events: { event: NeuSchedulerEvent; slot: SchedulerSeriesSlot | null }[] =
      this.events().map(event => ({ event, slot: null }));
    for (const series of this.series()) {
      events.push(...expandSchedulerSeries(series, anchor, lastDay, clock));
    }
    const entries = events
      .filter(({ event }) => Number.isFinite(event.start) && Number.isFinite(event.end) &&
        Math.abs(event.start) < 8.64e15 && Math.abs(event.end) < 8.64e15 && event.end > event.start)
      .map(({ event, slot }) => ({
        event,
        slot,
        key: (slot ? 'series:' : 'event:') + event.id,
        first: localMinute(clock, event.start).slice(0, 10),
        final: localMinute(clock, event.end - 1).slice(0, 10),
        label: timeLabel.formatRange(event.start, event.end),
      }))
      .sort((left, right) => left.event.start - right.event.start);
    return visibleDays.map(date => ({
      date,
      label: dateLabel.format(Date.parse(date)),
      events: entries.filter(entry => entry.first <= date && entry.final >= date).map(entry => ({
        ...entry,
        context: { $implicit: {
          event: entry.event,
          date,
          timeLabel: entry.label,
          seriesId: entry.slot?.series.id ?? null,
          occurrenceDate: entry.slot?.date ?? null,
          edit: editable ? (event: Event) => this.open(date, entry.event, event.currentTarget, entry.slot) : null,
        } } satisfies { readonly $implicit: NeuSchedulerItemContext },
      })),
    }));
  });

  protected move(direction: -1 | 1): void {
    const date = this.date();
    if (!civilDate(date)) return;
    const next = addDays(date, direction * (this.view() === 'day' ? 1 : 7));
    if (civilDate(next)) this.dateChange.emit(next);
  }

  protected open(
    date: string,
    event: NeuSchedulerEvent | null,
    opener: EventTarget | null,
    occurrence: SchedulerSeriesSlot | null = null,
  ): void {
    const clock = this.clock();
    if (this.readonly() || !clock) return;
    this.opener = opener instanceof HTMLElement ? opener : undefined;
    this.startTextValid.set(true);
    this.durationTextValid.set(true);
    this.draft.set({
      id: event?.id ?? null,
      originalStart: event?.start ?? null,
      occurrence: event && occurrence ? { ...occurrence, event } : null,
      scope: 'occurrence',
      title: event?.title ?? '',
      start: event ? localMinute(clock, event.start) : date + 'T09:00',
      duration: event ? (event.end - event.start) / MINUTE : 30,
    });
    afterNextRender(() => this.titleInput()?.focus(), { injector: this.injector });
  }

  protected close(): void {
    this.draft.set(null);
    this.opener?.focus();
    this.opener = undefined;
  }

  protected updateDraft<K extends 'title' | 'start' | 'duration'>(key: K, value: Draft[K]): void {
    this.draft.update(draft => draft && { ...draft, [key]: value });
  }

  protected onEditorEscape(event: Event): void {
    if (!event.defaultPrevented) this.close();
    else if (event.target instanceof Element && event.target.closest('neu-date-input')) this.startTextValid.set(true);
  }

  protected setScope(value: unknown): void {
    const draft = this.draft();
    const clock = this.clock();
    if (!clock || !draft?.occurrence || (value !== 'occurrence' && value !== 'series')) return;
    const { date, series: openedSeries } = draft.occurrence;
    const series = this.series().find(candidate => candidate.id === openedSeries.id);
    if (!series) {
      this.close();
      return;
    }
    const occurrence = { ...draft.occurrence, series };
    this.startTextValid.set(true);
    this.durationTextValid.set(true);
    if (value === 'series') {
      this.draft.set({ ...draft, occurrence, scope: value, title: series.title, start: series.start, duration: series.durationMinutes });
      return;
    }
    const entry = this.days().flatMap(day => day.events).find(({ slot }) => slot?.date === date && slot.series.id === series.id);
    const { title, start, end } = entry?.event ?? draft.occurrence.event;
    this.draft.set({ ...draft, occurrence, scope: value, title, start: localMinute(clock, start), duration: (end - start) / MINUTE });
  }

  protected setStart(value: unknown): void {
    this.startTextValid.set(true);
    this.updateDraft('start', isLocalDateTime(value) ? value.slice(0, 16) : '');
  }

  protected setSeriesTime(time: unknown): void {
    const form = this.draft();
    this.startTextValid.set(true);
    if (form?.occurrence) this.updateDraft('start', isLocalTime(time)
      ? form.occurrence.series.start.slice(0, 11) + time.slice(0, 5) : '');
  }

  protected setDuration(value: number | null): void {
    this.durationTextValid.set(true);
    this.updateDraft('duration', value);
  }

  protected skipOccurrence(): void {
    const form = this.draft();
    if (!form?.occurrence || form.scope !== 'occurrence' || this.readonly()) return;
    const { date, series } = form.occurrence;
    const addButton = this.opener?.closest('.neu-scheduler__day')
      ?.querySelector<HTMLButtonElement>('.neu-scheduler__add');
    this.draft.set(null);
    this.opener = undefined;
    this.seriesChange.emit({ kind: 'skip-occurrence', seriesId: series.id, date });
    afterNextRender({
      write: () => (addButton?.isConnected ? addButton : this.previousButton().nativeElement).focus(),
    }, { injector: this.injector });
  }

  protected save(event: Event): void {
    event.preventDefault();
    const draft = this.draft();
    const clock = this.clock();
    if (!clock || !draft || draft.duration === null || this.readonly() || !this.canSave()) return;
    if (draft.scope === 'series' && draft.occurrence) {
      this.seriesChange.emit({
        kind: 'update-series',
        seriesId: draft.occurrence.series.id,
        changes: { title: draft.title.trim(), start: draft.start, durationMinutes: draft.duration },
      });
      return;
    }

    const [first] = this.starts();
    if (first === undefined) return;

    // Preserve the exact original instant when the displayed civil minute was unchanged.
    const existing = draft.originalStart;
    const start = existing !== null && localMinute(clock, existing) === draft.start ? existing : first;
    const end = start + Math.round(draft.duration * MINUTE);
    if (!Number.isSafeInteger(end) || end <= start || end >= 8.64e15) return;
    const details = { title: draft.title.trim(), start, end };
    if (draft.occurrence) {
      const { date, series } = draft.occurrence;
      this.seriesChange.emit({ kind: 'update-occurrence', seriesId: series.id, date, event: details });
      return;
    }
    if (draft.id === null) {
      this.close();
      this.eventChange.emit({ kind: 'create', event: details });
      return;
    }
    this.eventChange.emit({ kind: 'update', id: draft.id, event: details });
  }
}
