import { civilDate, localDateTime, type CivilDate, type LocalDateTime } from './neu-date-value';

function escapePattern(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ +/g, '\\s+');
}

/** Parses the visible Gregorian date and the optional 24-hour local clock. */
export function createCivilTextParser(formatter: Intl.DateTimeFormat) {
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
  const date = new RegExp('^' + datePattern + '$', 'u');
  const dateTime = new RegExp('^' + datePattern + ',\\s*(?<time>\\d{2}:\\d{2}(?::\\d{2})?)$', 'u');
  const completeYear = (value: string, referenceYear: number) =>
    value.length === 4 || (year === '2-digit' ? value.length === 2 : Number(value) === referenceYear);

  function readDate(parts: Record<string, string> | undefined, referenceYear: number): CivilDate {
    if (!parts || !completeYear(parts['year'], referenceYear)) throw new RangeError('Invalid localized date');
    const numericMonth = writtenMonth ? months.get(parts['month']) : parts['month'];
    if (!numericMonth) throw new RangeError('Invalid localized month');
    const digitsOfYear = parts['year'];
    const fullYear = year === '2-digit' && digitsOfYear.length <= 2
      ? Math.floor(referenceYear / 100) * 100 + Number(digitsOfYear)
      : Number(digitsOfYear);
    return civilDate(`${String(fullYear).padStart(4, '0')}-${numericMonth.padStart(2, '0')}-${parts['day'].padStart(2, '0')}`);
  }

  return {
    parseDate(text: string, referenceYear: number): CivilDate {
      return readDate(date.exec(normalize(text))?.groups, referenceYear);
    },
    parseDateTime(text: string, referenceYear: number): LocalDateTime {
      const parts = dateTime.exec(normalize(text))?.groups;
      if (!parts) throw new RangeError('Invalid localized date and time');
      return localDateTime(`${readDate(parts, referenceYear)}T${parts['time']}`);
    },
    isCompleteDate(text: string, referenceYear: number): boolean {
      const parts = date.exec(normalize(text))?.groups;
      return !!parts && completeYear(parts['year'], referenceYear);
    },
  };
}
