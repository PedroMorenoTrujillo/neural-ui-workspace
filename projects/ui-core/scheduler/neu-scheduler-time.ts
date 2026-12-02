export const MINUTE = 60_000;
export const DAY = 24 * 60 * MINUTE;

export function dateString(instant: number): string {
  return new Date(instant).toISOString().slice(0, 10);
}

export function civilDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !value.startsWith('0000-') &&
    Number.isFinite(Date.parse(value)) && dateString(Date.parse(value)) === value;
}

/** Date construction uses UTC only as a calendar arithmetic carrier. */
export function addDays(date: string, count: number): string {
  return dateString(Date.parse(date) + count * DAY);
}

export function clockFor(timeZone: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    calendar: 'iso8601',
    numberingSystem: 'latn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
}

export function localMinute(formatter: Intl.DateTimeFormat, instant: number): string {
  const part = Object.fromEntries(
    formatter.formatToParts(instant).map(({ type, value }) => [type, value]),
  );
  return part['year'].padStart(4, '0') + '-' + part['month'] + '-' + part['day'] +
    'T' + part['hour'] + ':' + part['minute'];
}

export function validCivilMinute(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) && civilDate(value.slice(0, 10)) &&
    Number.isFinite(Date.parse(value + 'Z')) && new Date(value + 'Z').toISOString().slice(0, 16) === value;
}

/** Resolve a civil minute in the configured zone, including DST gaps and overlaps. */
export function instantsFor(formatter: Intl.DateTimeFormat, value: string): readonly number[] {
  if (!validCivilMinute(value)) return [];
  const civil = Date.parse(value + 'Z');

  // Sampling around the local day includes offsets on both sides of an ordinary DST transition.
  const offsets = new Set([civil - 36 * 60 * MINUTE, civil, civil + 36 * 60 * MINUTE]
    .map(sample => Date.parse(localMinute(formatter, sample) + 'Z') - sample));
  return [...offsets]
    .map(offset => civil - offset)
    .filter(candidate => localMinute(formatter, candidate) === value)
    .sort((left, right) => left - right);
}
