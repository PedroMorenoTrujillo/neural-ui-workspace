import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { NeuDateInputComponent } from '@neural-ui/core/date-input';
import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
import { NeuSelectComponent } from '@neural-ui/core/select';
import {
  NeuSchedulerComponent,
  NeuSchedulerItemDirective,
  type NeuSchedulerEventProposal,
} from './neu-scheduler.component';
import type { NeuSchedulerSeries, NeuSchedulerSeriesProposal } from './neu-scheduler-series';

@Component({
  imports: [NeuSchedulerComponent, NeuSchedulerItemDirective],
  template: `
    <neu-scheduler date="2026-03-28" timeZone="UTC" [series]="series" [readonly]="readonly()">
      <ng-template neuSchedulerItem let-item>
        <span>{{ item.date }} | {{ item.occurrenceDate }} | {{ item.seriesId }} | {{ item.event.title }}</span>
        @if (item.edit; as edit) {
          <button type="button" class="custom-edit" (click)="edit($event)">Change {{ item.event.title }}</button>
        }
      </ng-template>
    </neu-scheduler>
  `,
})
class SchedulerTemplateFixture {
  readonly readonly = signal(false);
  readonly series: readonly NeuSchedulerSeries[] = [{
    id: 'overnight', title: 'Release window', timeZone: 'Europe/Madrid',
    start: '2026-03-29T00:15', durationMinutes: 90,
  }];
}

function create(date: string, timeZone: string) {
  const fixture = TestBed.createComponent(NeuSchedulerComponent);
  fixture.componentRef.setInput('date', date);
  fixture.componentRef.setInput('timeZone', timeZone);
  fixture.componentRef.setInput('view', 'day');
  fixture.detectChanges();
  const element: HTMLElement = fixture.nativeElement;
  const button = (text: string) => [...element.querySelectorAll('button')].find(node => node.textContent?.trim() === text)!;
  const dateInput = () => fixture.debugElement.query(By.directive(NeuDateInputComponent)).componentInstance as
    NeuDateInputComponent<'datetime' | 'time'>;
  const changeScope = (value: string) => {
    const select = fixture.debugElement.query(By.directive(NeuSelectComponent)).componentInstance as NeuSelectComponent;
    select.value.set(value);
    fixture.detectChanges();
  };
  const enter = (type: string, value: string) => {
    const selector = type === 'text' ? 'neu-input'
      : type === 'number' ? 'neu-number-input' : 'neu-date-input';
    const field = element.querySelector<HTMLInputElement>(selector + ' input')!;
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  };
  const proposals: NeuSchedulerEventProposal[] = [];
  fixture.componentInstance.eventChange.subscribe(proposal => proposals.push(proposal));
  return { fixture, element, button, enter, proposals, dateInput, changeScope };
}

describe('Scheduler agenda candidate', () => {
  it('reports an invalid display zone and renders again once the owner corrects it', () => {
    const { fixture, element, button, proposals } = create('2026-03-28', 'Europe/Madrid');
    expect(button('Add appointment')).toBeDefined();
    fixture.componentRef.setInput('timeZone', 'Europe/Madird');
    fixture.detectChanges();
    expect(element.querySelector('[role=status]')?.textContent).toContain('Configure a valid time zone');
    expect(button('Add appointment')).toBeUndefined();
    expect(proposals).toEqual([]);

    fixture.componentRef.setInput('timeZone', 'Europe/Madrid');
    fixture.detectChanges();
    expect(element.querySelector('[role=status]')).toBeNull();
    expect(button('Add appointment')).toBeDefined();
  });

  it('uses the consuming locale for duration controls', () => {
    TestBed.overrideProvider(NEURAL_LOCALE, { useValue: 'es-ES' });
    const { fixture, element, button } = create('2026-03-28', 'Europe/Madrid');
    button('Añadir cita').click();
    fixture.detectChanges();
    expect(element.querySelector('neu-number-input button[aria-label="Aumentar"]')).not.toBeNull();
    expect(element.querySelector('neu-number-input button[aria-label="Disminuir"]')).not.toBeNull();
  });

  it('lets an inner control consume Escape before closing the editor on a subsequent Escape', () => {
    const { fixture, element, button, proposals } = create('2026-03-28', 'UTC');
    const add = button('Add appointment');
    add.focus();
    add.click();
    fixture.detectChanges();
    const field = element.querySelector<HTMLInputElement>('form neu-input input')!;
    const consumed = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    consumed.preventDefault();
    field.dispatchEvent(consumed);
    fixture.detectChanges();
    expect(element.querySelector('form')).not.toBeNull();
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(element.querySelector('form')).toBeNull();
    expect(document.activeElement).toBe(add);
    expect(proposals).toEqual([]);
  });
  it('lets the application render each displayed day with the occurrence date and its own edit action', () => {
    const fixture = TestBed.createComponent(SchedulerTemplateFixture);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const rows = [...element.querySelectorAll('li')];
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('2026-03-28 | 2026-03-29 | overnight | Release window');
    expect(rows[1].textContent).toContain('2026-03-29 | 2026-03-29 | overnight | Release window');

    const action = rows[0].querySelector<HTMLButtonElement>('.custom-edit')!;
    action.focus();
    action.click();
    fixture.detectChanges();
    const title = element.querySelector<HTMLInputElement>('form neu-input input')!;
    expect(title.value).toBe('Release window');
    expect(document.activeElement).toBe(title);
    const close = [...element.querySelectorAll<HTMLButtonElement>('form button')]
      .find(button => button.textContent?.trim() === 'Close editor')!;
    close.click();
    fixture.detectChanges();
    expect(document.activeElement).toBe(action);

    fixture.componentInstance.readonly.set(true);
    fixture.detectChanges();
    expect(element.querySelector('.custom-edit')).toBeNull();
    expect(element.querySelectorAll('li')).toHaveLength(2);
  });

  it('proposes navigation and a new appointment without changing its inputs', () => {
    const { fixture, element, button, enter, proposals } = create('2026-11-02', 'Europe/Madrid');
    const dates: string[] = [];
    fixture.componentInstance.dateChange.subscribe(date => dates.push(date));
    button('Next').click();
    expect(dates).toEqual(['2026-11-03']);
    expect(fixture.componentInstance.date()).toBe('2026-11-02');

    const add = button('Add appointment');
    add.click();
    fixture.detectChanges();
    enter('text', 'Daily handoff');
    const save = button('Save appointment');
    save.click();
    save.click();
    fixture.detectChanges();
    expect(proposals).toEqual([{
      kind: 'create',
      event: {
        title: 'Daily handoff',
        start: Date.parse('2026-11-02T08:00Z'),
        end: Date.parse('2026-11-02T08:30Z'),
      },
    }]);
    expect(fixture.componentInstance.events()).toEqual([]);
    expect(element.querySelector('li')).toBeNull();
    expect(element.querySelector('form')).toBeNull();
    expect(element.ownerDocument.activeElement).toBe(add);
  });

  it('blocks a skipped DST minute and uses the earlier repeated instant for a new event', () => {
    const { button, enter, fixture, proposals } = create('2026-03-29', 'Europe/Madrid');
    button('Add appointment').click();
    fixture.detectChanges();
    enter('text', 'Handoff');
    enter('datetime-local', '2026-03-29T02:30');
    expect(button('Save appointment').disabled).toBe(true);
    expect(proposals).toEqual([]);

    enter('datetime-local', '2026-10-25T02:30');
    button('Save appointment').click();
    expect(proposals[0]?.event.start).toBe(Date.parse('2026-10-25T00:30Z'));
  });

  it('preserves the later repeated instant when editing the title and exposes readonly view', () => {
    const { fixture, element, button, enter, proposals } = create('2026-10-25', 'Europe/Madrid');
    const start = Date.parse('2026-10-25T01:30Z');
    fixture.componentRef.setInput('events', [{ id: 'later', title: 'Late shift', start, end: start + 30 * 60_000 }]);
    fixture.detectChanges();
    button('Edit').click();
    fixture.detectChanges();
    enter('text', 'New handoff title');
    button('Save appointment').click();
    expect(proposals[0]).toEqual({
      kind: 'update', id: 'later', event: { title: 'New handoff title', start, end: start + 30 * 60_000 },
    });

    fixture.componentRef.setInput('readonly', true);
    fixture.componentRef.setInput('view', 'week');
    fixture.detectChanges();
    expect(element.querySelectorAll('section')).toHaveLength(7);
    expect(button('Add appointment')).toBeUndefined();
    expect(button('Edit')).toBeUndefined();
    expect(element.querySelector('form')).toBeNull();
  });

  it('moves by one week in Spanish and suppresses navigation for invalid calendar dates', () => {
    TestBed.configureTestingModule({ providers: [{ provide: NEURAL_LOCALE, useValue: 'es-ES' }] });
    const { fixture, element, button } = create('2026-11-02', 'Europe/Madrid');
    const dates: string[] = [];
    const views: string[] = [];
    fixture.componentInstance.dateChange.subscribe(date => dates.push(date));
    fixture.componentInstance.viewChange.subscribe(view => views.push(view));

    button('Semana').click();
    expect(views).toEqual(['week']);
    fixture.componentRef.setInput('view', 'week');
    fixture.detectChanges();
    button('Anterior').click();
    expect(dates).toEqual(['2026-10-26']);

    fixture.componentRef.setInput('date', '2026-02-30');
    fixture.detectChanges();
    expect(element.querySelectorAll('section')).toHaveLength(0);
    button('Siguiente').click();
    expect(dates).toEqual(['2026-10-26']);

    fixture.componentRef.setInput('date', '9999-12-31');
    fixture.detectChanges();
    expect(element.querySelectorAll('section')).toHaveLength(1);
    button('Siguiente').click();
    expect(dates).toEqual(['2026-10-26']);
  });

  it('keeps invalid edits from emitting proposals and restores the editor trigger on close', () => {
    const { fixture, element, button, enter, proposals } = create('2026-11-02', 'Europe/Madrid');
    const trigger = button('Add appointment');
    trigger.focus();
    trigger.click();
    fixture.detectChanges();
    const form = element.querySelector('form')!;
    const submit = () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    enter('text', '  ');
    expect(submit()).toBe(false);
    enter('text', 'Handoff');
    enter('number', '');
    submit();
    enter('number', '0');
    submit();
    enter('number', '1000000000000');
    submit();
    enter('number', '30');
    enter('datetime-local', '');
    submit();
    expect(proposals).toEqual([]);

    button('Close editor').click();
    fixture.detectChanges();
    expect(element.querySelector('form')).toBeNull();
    expect(element.ownerDocument.activeElement).toBe(trigger);
  });

  it('proposes editing or skipping one occurrence and editing the whole series separately', () => {
    const { fixture, element, button, enter, proposals, dateInput, changeScope } = create('2026-03-29', 'UTC');
    const series: NeuSchedulerSeries = {
      id: 'standup', title: 'Weekly standup', timeZone: 'Europe/Madrid',
      start: '2026-03-22T09:00', durationMinutes: 30,
    };
    fixture.componentRef.setInput('series', [series]);
    const changes: NeuSchedulerSeriesProposal[] = [];
    fixture.componentInstance.seriesChange.subscribe(change => changes.push(change));
    fixture.detectChanges();

    expect(element.querySelector('li')?.textContent).toContain('Weekly series');
    button('Edit').click();
    fixture.detectChanges();
    expect(dateInput().value()).toBe('2026-03-29T07:00');
    enter('text', 'Only this time');
    button('Save appointment').click();
    expect(changes[0]).toEqual({
      kind: 'update-occurrence', seriesId: 'standup', date: '2026-03-29',
      event: { title: 'Only this time', start: Date.parse('2026-03-29T07:00Z'), end: Date.parse('2026-03-29T07:30Z') },
    });

    changeScope('series');
    expect(dateInput().value()).toBe('09:00');
    expect(button('Skip this appointment')).toBeUndefined();
    enter('time', '10:00');
    button('Save appointment').click();
    expect(changes[1]).toEqual({
      kind: 'update-series', seriesId: 'standup',
      changes: { title: 'Weekly standup', start: '2026-03-22T10:00', durationMinutes: 30 },
    });
    changeScope('occurrence');
    expect(dateInput().value()).toBe('2026-03-29T07:00');
    button('Skip this appointment').click();
    fixture.detectChanges();
    expect(changes[2]).toEqual({ kind: 'skip-occurrence', seriesId: 'standup', date: '2026-03-29' });
    expect(proposals).toEqual([]);
    expect(fixture.componentInstance.series()).toEqual([series]);
    expect(element.querySelector('form')).toBeNull();
  });

  it('keeps accepted series changes when changing scope and saving again', () => {
    const { fixture, element, button, enter, changeScope } = create('2026-03-29', 'Europe/Madrid');
    const series: NeuSchedulerSeries = {
      id: 'review', title: 'Weekly review', timeZone: 'Europe/Madrid',
      start: '2026-03-22T09:00', durationMinutes: 45,
    };
    fixture.componentRef.setInput('series', [series]);
    const changes: NeuSchedulerSeriesProposal[] = [];
    fixture.componentInstance.seriesChange.subscribe(change => {
      changes.push(change);
      if (change.kind === 'update-series') {
        fixture.componentRef.setInput('series', [{ ...series, ...change.changes }]);
      }
    });
    fixture.detectChanges();

    button('Edit').click();
    fixture.detectChanges();
    changeScope('series');
    enter('text', 'Confirmed review');
    enter('time', '10:00');
    button('Save appointment').click();
    fixture.detectChanges();
    expect(element.querySelector('li')?.textContent).toContain('Confirmed review');

    changeScope('occurrence');
    changeScope('series');
    enter('number', '50');
    button('Save appointment').click();
    fixture.detectChanges();

    expect(changes[1]).toEqual({
      kind: 'update-series', seriesId: 'review',
      changes: { title: 'Confirmed review', start: '2026-03-22T10:00', durationMinutes: 50 },
    });
    expect(element.querySelector('li')?.textContent).toContain('Confirmed review');
  });

  it('closes the editor when switching scope after the series is removed', () => {
    const { fixture, element, button, changeScope } = create('2026-03-29', 'Europe/Madrid');
    fixture.componentRef.setInput('series', [{
      id: 'review', title: 'Weekly review', timeZone: 'Europe/Madrid',
      start: '2026-03-22T09:00', durationMinutes: 45,
    }]);
    fixture.detectChanges();
    button('Edit').click();
    fixture.detectChanges();
    fixture.componentRef.setInput('series', []);
    fixture.detectChanges();

    changeScope('series');

    expect(element.querySelector('form')).toBeNull();
  });

  it('can return to editing the original occurrence after the visible week changes', () => {
    const { fixture, element, button, enter, dateInput, changeScope } = create('2026-03-29', 'UTC');
    fixture.componentRef.setInput('series', [{
      id: 'updates', title: 'Weekly updates', timeZone: 'Europe/Madrid',
      start: '2026-03-22T09:00', durationMinutes: 45,
    }]);
    fixture.detectChanges();
    const changes: NeuSchedulerSeriesProposal[] = [];
    fixture.componentInstance.seriesChange.subscribe(change => changes.push(change));
    button('Edit').click();
    fixture.detectChanges();

    changeScope('series');
    enter('number', '10081');
    element.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(changes).toEqual([]);

    fixture.componentRef.setInput('date', '2026-04-05');
    fixture.detectChanges();
    changeScope('invalid');
    expect(dateInput().mode()).toBe('time');
    changeScope('occurrence');
    expect(dateInput().value()).toBe('2026-03-29T07:00');
    button('Save appointment').click();
    expect(changes[0]).toMatchObject({ kind: 'update-occurrence', seriesId: 'updates', date: '2026-03-29' });
  });

  it('saves a weekly civil time even when it did not occur on the first scheduled date', () => {
    const { fixture, element, button, enter, dateInput, changeScope } = create('2026-04-05', 'Europe/Madrid');
    const series: NeuSchedulerSeries = {
      id: 'updates', title: 'Weekly updates', timeZone: 'Europe/Madrid',
      start: '2026-03-29T02:30', durationMinutes: 45,
    };
    fixture.componentRef.setInput('series', [series]);
    fixture.detectChanges();
    const changes: NeuSchedulerSeriesProposal[] = [];
    fixture.componentInstance.seriesChange.subscribe(change => changes.push(change));
    button('Edit').click();
    fixture.detectChanges();

    changeScope('series');
    expect(dateInput().value()).toBe('02:30');
    expect(element.querySelector('.neu-scheduler__notice')).toBeNull();
    enter('time', '');
    expect(button('Save appointment').disabled).toBe(true);
    enter('time', '02:30');
    enter('text', 'Updated title');
    enter('number', '60');
    expect(button('Save appointment').disabled).toBe(false);
    button('Save appointment').click();
    expect(changes).toEqual([{
      kind: 'update-series', seriesId: series.id,
      changes: { title: 'Updated title', start: series.start, durationMinutes: 60 },
    }]);
  });

  it('names edit actions after their appointments and moves focus to the day when an occurrence is removed', () => {
    const { fixture, element, button } = create('2026-04-05', 'Europe/Madrid');
    const series: NeuSchedulerSeries = {
      id: 'updates', title: 'Weekly updates', timeZone: 'Europe/Madrid',
      start: '2026-04-05T07:30', durationMinutes: 45,
    };
    fixture.componentRef.setInput('series', [series]);
    fixture.componentRef.setInput('events', [{
      id: 'standalone', title: 'Pickup', start: Date.parse('2026-04-05T07:00Z'), end: Date.parse('2026-04-05T08:00Z'),
    }]);
    fixture.detectChanges();
    fixture.componentInstance.seriesChange.subscribe(proposal => {
      if (proposal.kind === 'skip-occurrence') {
        fixture.componentRef.setInput('series', [{ ...series, exceptions: [proposal.date] }]);
      }
    });

    const edit = element.querySelector<HTMLButtonElement>('button[aria-label="Edit Weekly updates"]')!;
    expect(edit).not.toBeNull();
    expect(element.querySelector('button[aria-label="Edit Pickup"]')).not.toBeNull();
    edit.focus();
    edit.click();
    fixture.detectChanges();
    const skip = button('Skip this appointment');
    skip.focus();
    skip.click();
    fixture.detectChanges();
    expect(edit.isConnected).toBe(false);
    expect(element.querySelector('form')).toBeNull();
    expect(element.ownerDocument.activeElement).toBe(button('Add appointment'));
  });

  it('ignores edit and skip actions after the application changes to read-only', () => {
    const mounted = create('2026-03-29', 'UTC');
    const { fixture, element, button } = mounted;
    fixture.componentRef.setInput('series', [{
      id: 'updates', title: 'Weekly updates', timeZone: 'UTC',
      start: '2026-03-22T09:00', durationMinutes: 45,
    }]);
    fixture.detectChanges();
    const changes: NeuSchedulerSeriesProposal[] = [];
    fixture.componentInstance.seriesChange.subscribe(change => changes.push(change));
    const edit = button('Edit');
    edit.click();
    fixture.detectChanges();
    const skip = button('Skip this appointment');

    fixture.componentRef.setInput('readonly', true);
    skip.click();
    button('Close editor').click();
    edit.click();
    expect(changes).toEqual([]);
    fixture.componentRef.setInput('readonly', false);
    fixture.detectChanges();
    expect(element.querySelector('form')).toBeNull();
  });
});
