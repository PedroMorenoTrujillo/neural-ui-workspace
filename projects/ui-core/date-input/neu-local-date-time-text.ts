import { localDateTime, type LocalDateTime } from './neu-date-value';

function escapePattern(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ +/g, '\\s+');
}

/** Parses the visible Gregorian date format followed by a 24-hour local clock. */
export function createLocalDateTimeParser(formatter: Intl.DateTimeFormat) {
  const { locale, month, year, numberingSystem } = formatter.resolvedOptions();
  const numbers = new Intl.NumberFormat(locale, { numberingSystem, useGrouping: false });
  const digits = new Map(Array.from({ length: 10 }, (_, digit) => [numbers.format(digit), String(digit)]));
  const normalize = (text: string) => text.toLocaleLowerCase(locale)
    .replace(/[\u061c\u200e\u200f]/g, '')
    .replace(/\p{Decimal_Number}/gu, (digit) => digits.get(digit) ?? digit)
    .replace(/\s+/g, ' ');
  const partsFor = (index: number) => formatter.formatToParts(new Date(Date.UTC(2024, index, 23)));
  const writtenMonth = month === 'short' || month === 'long';
  const months = new Map<string, string>();
  if (writtenMonth) {
    for (let index = 0; index < 12; index++) {
      const token = partsFor(index).find((part) => part.type === 'month');
      if (token) months.set(normalize(token.value), String(index + 1));
    }
  }

  const datePattern = partsFor(10).map(({ type, value }) => {
    switch (type) {
      case 'day': return '(?<day>\\d{1,2})';
      case 'month': return writtenMonth ? '(?<month>.+?)' : '(?<month>\\d{1,2})';
      case 'year': return '(?<year>\\d{1,4})';
      case 'weekday': return '[\\p{L}\\p{M}. ]+';
      default: return escapePattern(normalize(value));
    }
  }).join('');
  const pattern = new RegExp('^' + datePattern + ',\\s*(?<time>\\d{2}:\\d{2}(?::\\d{2})?)$', 'u');

  return (text: string, referenceYear: number): LocalDateTime => {
    const parts = pattern.exec(normalize(text))?.groups;
    if (!parts) throw new RangeError('Invalid localized date and time');
    const numericMonth = writtenMonth ? months.get(parts['month']) : parts['month'];
    if (!numericMonth) throw new RangeError('Invalid localized month');
    const digitsOfYear = parts['year'];
    const fullYear = year === '2-digit' && digitsOfYear.length <= 2
      ? Math.floor(referenceYear / 100) * 100 + Number(digitsOfYear)
      : Number(digitsOfYear);
    return localDateTime(
      `${String(fullYear).padStart(4, '0')}-${numericMonth.padStart(2, '0')}-${parts['day'].padStart(2, '0')}T${parts['time']}`,
    );
  };
}
