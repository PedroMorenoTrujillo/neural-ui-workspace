import { expandSchedulerSeries, type NeuSchedulerSeries } from './neu-scheduler-series';
import { clockFor, instantsFor } from './neu-scheduler-time';

const weekly: NeuSchedulerSeries = {
  id: 'updates',
  title: 'Weekly updates',
  timeZone: 'Europe/Madrid',
  start: '2026-03-22T09:00',
  durationMinutes: 45,
};

function expand(series: NeuSchedulerSeries, firstDay: string, lastDay = firstDay) {
  return expandSchedulerSeries(series, firstDay, lastDay, clockFor('UTC'))
    .map(({ slot, event }) => [slot.date, new Date(event.start).toISOString(), event.title]);
}

describe('weekly scheduler series', () => {
  it('keeps the recurring local hour through a daylight saving transition', () => {
    expect(expand(weekly, '2026-03-22', '2026-04-04')).toEqual([
      ['2026-03-22', '2026-03-22T08:00:00.000Z', 'Weekly updates'],
      ['2026-03-29', '2026-03-29T07:00:00.000Z', 'Weekly updates'],
    ]);
  });

  it('omits a nonexistent minute and uses the earlier instant for repeated minutes', () => {
    expect(expand({ ...weekly, start: '2026-03-29T02:30' }, '2026-03-29')).toEqual([]);
    expect(expand({ ...weekly, start: '2026-10-25T02:30' }, '2026-10-25')).toEqual([
      ['2026-10-25', '2026-10-25T00:30:00.000Z', 'Weekly updates'],
    ]);
  });

  it('uses the interval, inclusive end and exceptions in the series zone', () => {
    expect(expand({
      ...weekly, intervalWeeks: 2, until: '2026-04-19', exceptions: ['2026-04-05'],
    }, '2026-03-22', '2026-04-21')).toEqual([
      ['2026-03-22', '2026-03-22T08:00:00.000Z', 'Weekly updates'],
      ['2026-04-19', '2026-04-19T07:00:00.000Z', 'Weekly updates'],
    ]);
  });

  it('preserves the original date of a moved override and honors exceptions', () => {
    const changed = {
      ...weekly,
      overrides: [{
        date: '2026-03-22',
        event: { title: 'Moved update', start: Date.parse('2026-06-02T10:00Z'), end: Date.parse('2026-06-02T11:00Z') },
      }],
    };
    expect(expand(changed, '2026-03-22')).toEqual([]);
    expect(expand(changed, '2026-06-02')).toContainEqual(['2026-03-22', '2026-06-02T10:00:00.000Z', 'Moved update']);
    expect(expand({ ...changed, exceptions: ['2026-03-22'] }, '2026-06-02'))
      .not.toContainEqual(['2026-03-22', '2026-06-02T10:00:00.000Z', 'Moved update']);
  });

  it('rejects overrides for days outside the weekly pattern or its cutoff', () => {
    const replacement = { title: 'Replacement', start: Date.parse('2026-03-22T11:00Z'), end: Date.parse('2026-03-22T11:30Z') };
    expect(expand({
      ...weekly,
      until: '2026-03-29',
      overrides: [
        { date: '2026-03-23', event: replacement },
        { date: '2026-04-05', event: replacement },
      ],
    }, '2026-03-22')).toEqual([
      ['2026-03-22', '2026-03-22T08:00:00.000Z', 'Weekly updates'],
    ]);
  });

  it('rejects malformed or out-of-range civil time edits before resolving the time zone', () => {
    const clock = clockFor('Europe/Madrid');
    expect(instantsFor(clock, '2026-04-01T10:30:15')).toEqual([]);
    expect(instantsFor(clock, '2026-04-01T24:00')).toEqual([]);
  });

  it('rejects invalid parameters and can jump directly to a distant week', () => {
    for (const invalid of [
      { intervalWeeks: 0 }, { intervalWeeks: 1.5 }, { until: '2026-02-31' },
      { timeZone: 'invalid' }, { durationMinutes: Infinity }, { durationMinutes: 20000 },
      { start: '2026-02-30T09:00' },
    ]) {
      expect(expand({ ...weekly, ...invalid }, '2026-03-22')).toEqual([]);
    }
    expect(expand({ ...weekly, start: '2000-01-03T09:00' }, '2099-12-01', '2099-12-07'))
      .toHaveLength(1);
  });
});
