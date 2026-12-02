import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormField, form } from '@angular/forms/signals';
import { NeuDateTimeRangeInputComponent } from './neu-date-time-range-input.component';
import { localDateTime, type LocalDateTimeRange } from './neu-date-value';

@Component({
  imports: [FormField, NeuDateTimeRangeInputComponent],
  template: '<neu-date-time-range-input [formField]="fields.period" locale="es-ES" />',
})
class FormExample {
  readonly model = signal<{ period: LocalDateTimeRange }>({ period: { start: null, end: null } });
  readonly fields = form(this.model);
}

function edit(field: HTMLInputElement, value: string): void {
  field.dispatchEvent(new FocusEvent('focus'));
  field.value = value;
  field.dispatchEvent(new InputEvent('input', { bubbles: true, data: value }));
}

describe('NeuDateTimeRangeInputComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  it('forwards touch from both endpoints and displays a supplied validation message', async () => {
    const fixture = TestBed.createComponent(NeuDateTimeRangeInputComponent);
    fixture.componentRef.setInput('invalid', true);
    fixture.componentRef.setInput('errors', [{ kind: 'availability', message: 'Unavailable period' }]);
    fixture.detectChanges();
    const touch = vi.fn();
    fixture.componentInstance.touch.subscribe(touch);
    const host: HTMLElement = fixture.nativeElement;
    for (const endpoint of host.querySelectorAll('input')) {
      endpoint.focus();
      endpoint.blur();
      await Promise.resolve();
    }
    expect(touch).toHaveBeenCalledTimes(2);
    expect(host.textContent).toContain('Unavailable period');
  });

  it('rejects reversed ranges, then publishes a corrected civil range through Signal Forms', () => {
    const fixture = TestBed.createComponent(FormExample);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const [start, end] = host.querySelectorAll('input');
    expect(host.querySelector('legend')?.textContent).toBe('Intervalo de fecha y hora');
    expect(start.getAttribute('aria-label')).toBe('Inicio');
    expect(end.getAttribute('aria-label')).toBe('Fin');
    edit(start, '2026-10-24T18:00');
    fixture.detectChanges();
    edit(end, '2026-10-23T19:00');
    fixture.detectChanges();
    expect(fixture.componentInstance.model().period).toEqual({ start: '2026-10-24T18:00', end: null });
    expect(end.getAttribute('aria-invalid')).toBe('true');
    expect(host.textContent).toContain('El fin no puede ser anterior al inicio.');
    edit(end, '2026-10-25T02:30');
    fixture.detectChanges();
    expect(fixture.componentInstance.model().period).toEqual({ start: '2026-10-24T18:00', end: '2026-10-25T02:30' });
    expect(end.hasAttribute('aria-invalid')).toBe(false);
  });

  it('honours same-second boundaries, external reset and disabled fields', () => {
    const fixture = TestBed.createComponent(NeuDateTimeRangeInputComponent);
    fixture.componentRef.setInput('locale', 'en-US');
    fixture.componentRef.setInput('value', { start: localDateTime('2026-12-01T08:00:00'), end: null });
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const [start, end] = host.querySelectorAll('input');
    edit(end, '2026-12-01T08:00');
    fixture.detectChanges();
    expect(fixture.componentInstance.value().end).toBe('2026-12-01T08:00');
    fixture.componentRef.setInput('value', { start: null, end: null });
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();
    expect(fixture.componentInstance.value()).toEqual({ start: null, end: null });
    expect(start.disabled && end.disabled).toBe(true);
    expect(start.value).toBe('');
    expect(end.value).toBe('');
  });

  it('discards an invalid draft on control reset without emitting another value', () => {
    const fixture = TestBed.createComponent(NeuDateTimeRangeInputComponent);
    fixture.componentRef.setInput('value', {
      start: localDateTime('2026-12-01T08:00'), end: localDateTime('2026-12-01T18:00'),
    });
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const [, end] = host.querySelectorAll('input');
    const changed = vi.fn();
    fixture.componentInstance.value.subscribe(changed);
    edit(end, '2026-12-01T06:00');
    fixture.detectChanges();
    expect(end.getAttribute('aria-invalid')).toBe('true');
    fixture.componentInstance.reset();
    fixture.detectChanges();
    expect(end.hasAttribute('aria-invalid')).toBe(false);
    expect(fixture.componentInstance.value().end).toBe('2026-12-01T18:00');
    expect(changed).not.toHaveBeenCalled();
  });

  it('has a focus target, forwards validation state and rejects endpoints beyond the bounds', () => {
    const fixture = TestBed.createComponent(NeuDateTimeRangeInputComponent);
    fixture.componentInstance.focus();
    fixture.componentInstance.reset();
    fixture.componentRef.setInput('earliest', localDateTime('2026-12-01T08:00'));
    fixture.componentRef.setInput('latest', localDateTime('2026-12-01T18:00'));
    fixture.componentRef.setInput('errorMessage', 'An interval is required');
    fixture.componentRef.setInput('invalid', true);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const [start, end] = host.querySelectorAll('input');
    fixture.componentInstance.focus();
    expect(document.activeElement).toBe(start);
    expect(host.textContent).toContain('An interval is required');
    edit(start, '2026-12-01T07:59');
    edit(end, '2026-12-01T18:01');
    fixture.detectChanges();
    expect(fixture.componentInstance.value()).toEqual({ start: null, end: null });
    expect(host.textContent).toContain('The date and time are outside the allowed range.');
    expect(start.getAttribute('aria-invalid')).toBe('true');
    expect(end.getAttribute('aria-invalid')).toBe('true');
  });
});
