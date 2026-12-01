import type { NeuSchedulerEvent } from './neu-scheduler.component';
import {
  DAY,
  MINUTE,
  civilDate,
  clockFor,
  dateString,
  instantsFor,
  localMinute,
  validCivilMinute,
} from './neu-scheduler-time';

export const MAX_SERIES_DURATION_MINUTES = 7 * DAY / MINUTE;

export interface NeuSchedulerOccurrenceOverride {
  /** Date of the original occurrence in the series time zone, even when the event is moved. */
  readonly date: string;
  readonly event: Omit<NeuSchedulerEvent, 'id'>;
}

export interface NeuSchedulerSeries {
  readonly id: string;
  readonly title: string;
  readonly timeZone: string;
  /** First scheduled civil minute (YYYY-MM-DDTHH:mm) in the series time zone. */
  readonly start: string;
  /** Elapsed duration in minutes, up to seven days. */
  readonly durationMinutes: number;
  /** A positive integer. Defaults to one week. */
  readonly intervalWeeks?: number;
  /** Inclusive final date (YYYY-MM-DD) in the series time zone. */
  readonly until?: string;
  /** Original dates to omit (YYYY-MM-DD). An exception takes precedence over an override. */
  readonly exceptions?: readonly string[];
  /** Replacement events keyed by their original dates. */
  readonly overrides?: readonly NeuSchedulerOccurrenceOverride[];
}

export type NeuSchedulerSeriesProposal =
  | { readonly kind: 'update-occurrence'; readonly seriesId: string; readonly date: string; readonly event: Omit<NeuSchedulerEvent, 'id'> }
  | { readonly kind: 'skip-occurrence'; readonly seriesId: string; readonly date: string }
  | { readonly kind: 'update-series'; readonly seriesId: string; readonly changes: Pick<NeuSchedulerSeries, 'title' | 'start' | 'durationMinutes'> };

export interface SchedulerSeriesSlot {
  readonly date: string;
  readonly series: NeuSchedulerSeries;
}

interface SchedulerOccurrence {
  readonly event: NeuSchedulerEvent;
  readonly slot: SchedulerSeriesSlot;
}

/** Only evaluate weekly candidates close enough to intersect the rendered range. */
export function expandSchedulerSeries(
  series: NeuSchedulerSeries,
  firstDay: string,
  lastDay: string,
  displayClock: Intl.DateTimeFormat,
): SchedulerOccurrence[] {
  const duration = Math.round(series.durationMinutes * MINUTE);
  const interval = series.intervalWeeks ?? 1;
  if (!validCivilMinute(series.start) || !Number.isSafeInteger(interval) || interval < 1 ||
    !Number.isFinite(duration) || duration <= 0 || duration > MAX_SERIES_DURATION_MINUTES * MINUTE ||
    (series.until !== undefined && !civilDate(series.until))) return [];

  let clock: Intl.DateTimeFormat;
  try {
    clock = clockFor(series.timeZone);
  } catch {
    return [];
  }

  const anchor = Date.parse(series.start.slice(0, 10));
  const last = series.until === undefined ? Infinity : Date.parse(series.until);
  const step = interval * 7 * DAY;
  const exceptions = new Set(series.exceptions);
  const overrides = new Map(series.overrides?.map(({ date, event }) => [date, event]));
  const result: SchedulerOccurrence[] = [];

  // The range dates belong to the display zone. Pad for zone differences including the date line.
  const firstBound = Date.parse(firstDay) - 2 * DAY;
  const lastBound = Date.parse(lastDay) + 2 * DAY;
  const firstPossible = firstBound - duration;
  const lastPossible = Math.min(last, lastBound);
  const append = (date: string, event: Omit<NeuSchedulerEvent, 'id'>) => {
    if (!Number.isFinite(event.start) || !Number.isFinite(event.end) ||
      Math.abs(event.start) >= 8.64e15 || Math.abs(event.end) >= 8.64e15 ||
      event.end <= event.start || event.start > lastBound || event.end < firstBound) return;
    if (localMinute(displayClock, event.start).slice(0, 10) <= lastDay &&
      localMinute(displayClock, event.end - 1).slice(0, 10) >= firstDay) {
      result.push(makeOccurrence(series, date, event));
    }
  };
  const firstIndex = Math.max(0, Math.ceil((firstPossible - anchor) / step));
  for (let day = anchor + firstIndex * step; day <= lastPossible; day += step) {
    const date = dateString(day);
    if (!civilDate(date) || exceptions.has(date) || overrides.has(date)) continue;
    // Omit skipped civil minutes and use the earlier instant for repeated minutes.
    const [start] = instantsFor(clock, date + series.start.slice(10));
    if (start !== undefined) append(date, { title: series.title, start, end: start + duration });
  }

  // A moved override may enter this week even if its original scheduled date is far away.
  for (const [date, event] of overrides) {
    if (exceptions.has(date) || !civilDate(date)) continue;
    const day = Date.parse(date);
    if (day >= anchor && day <= last && (day - anchor) % step === 0) {
      append(date, event);
    }
  }
  return result;
}

function makeOccurrence(
  series: NeuSchedulerSeries,
  date: string,
  event: Omit<NeuSchedulerEvent, 'id'>,
): SchedulerOccurrence {
  return {
    event: { ...event, id: `${series.id.length}:${series.id}:${date}` },
    slot: { date, series },
  };
}
