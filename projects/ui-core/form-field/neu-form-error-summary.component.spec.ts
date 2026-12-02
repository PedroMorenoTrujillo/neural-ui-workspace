import { Component, EnvironmentInjector, createComponent, signal, viewChild } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { NeuFormErrorSummaryComponent, type NeuFormSummaryError } from './neu-form-error-summary.component';

@Component({
  imports: [NeuFormErrorSummaryComponent],
  template: `
    <neu-form-error-summary [errors]="errors()" />
    <input id="summary-first" />
    @if (revealed()) { <input id="summary-hidden" /> }
  `,
})
class SummaryExample {
  readonly summary = viewChild.required(NeuFormErrorSummaryComponent);
  readonly revealed = signal(false);
  readonly errors = signal<readonly NeuFormSummaryError[]>([]);
}

describe('NeuFormErrorSummary', () => {
  it('keeps focus in place when a revealed control is absent even after rendering', async () => {
    const fixture = TestBed.createComponent(SummaryExample);
    fixture.detectChanges();
    const example = fixture.componentInstance;
    example.errors.set([{
      controlId: 'missing-control',
      message: 'A control unavailable in this step',
      reveal: () => { example.revealed.set(true); },
    }]);
    await fixture.whenStable();
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('a');
    link.focus();
    link.click();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('#summary-hidden')).toBeTruthy();
    expect(document.activeElement).toBe(link);
  });

  it('retries focus after a reveal makes an existing disabled field available', async () => {
    const fixture = TestBed.createComponent(SummaryExample);
    fixture.detectChanges();
    const control: HTMLInputElement = fixture.nativeElement.querySelector('#summary-first');
    control.disabled = true;
    const focus = control.focus.bind(control);
    const attempts = vi.spyOn(control, 'focus').mockImplementation(() => {
      if (control.disabled) {
        control.disabled = false;
        return;
      }
      focus();
    });
    fixture.componentInstance.errors.set([{
      controlId: control.id, message: 'Enter the name', reveal: () => undefined,
    }]);
    await fixture.whenStable();
    fixture.nativeElement.querySelector('a').click();
    await fixture.whenStable();
    expect(attempts).toHaveBeenCalledTimes(2);
    expect(document.activeElement).toBe(control);
  });

  it('uses a relative escaped fragment when the render document has no location', () => {
    const renderDocument = document.implementation.createHTMLDocument();
    TestBed.overrideProvider(DOCUMENT, { useValue: renderDocument });
    const host = renderDocument.createElement('neu-form-error-summary');
    const ref = createComponent(NeuFormErrorSummaryComponent, {
      environmentInjector: TestBed.inject(EnvironmentInjector), hostElement: host,
    });
    try {
      ref.setInput('errors', [{ controlId: 'postal code:ES', message: 'Enter the postal code' }]);
      ref.changeDetectorRef.detectChanges();
      expect(host.querySelector('a')?.getAttribute('href')).toBe('#postal%20code%3AES');
    } finally {
      ref.destroy();
    }
  });

  it('focuses the summary after submit and each target after activation', async () => {
    const fixture = TestBed.createComponent(SummaryExample);
    fixture.detectChanges();
    const example = fixture.componentInstance;
    expect(fixture.nativeElement.querySelector('section')).toBeNull();
    example.errors.set([
      { controlId: 'summary-first', message: 'Enter the name' },
      { controlId: 'summary-hidden', message: 'Enter the address', reveal: () => example.revealed.set(true) },
    ]);
    example.summary().focus();
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(document.activeElement).toBe(root.querySelector('section'));
    const links = root.querySelectorAll('a');
    links[0].click();
    expect(document.activeElement?.id).toBe('summary-first');
    links[1].click();
    await fixture.whenStable();
    expect(document.activeElement?.id).toBe('summary-hidden');
    example.errors.set([]);
    await fixture.whenStable();
    expect(root.querySelector('section')).toBeNull();
  });

  it('leaves focus with the most recent error when an older reveal finishes later', async () => {
    const fixture = TestBed.createComponent(SummaryExample);
    fixture.detectChanges();
    const example = fixture.componentInstance;
    let finish!: () => void;
    const revealing = new Promise<void>(resolve => { finish = resolve; });
    example.errors.set([
      { controlId: 'summary-hidden', message: 'Address', reveal: () => revealing },
      { controlId: 'summary-first', message: 'Name' },
      { controlId: 'summary-hidden', message: 'Unavailable',
        reveal: () => Promise.reject(new Error('Section could not open')) },
    ]);
    await fixture.whenStable();
    const links: NodeListOf<HTMLAnchorElement> = fixture.nativeElement.querySelectorAll('a');
    links[0].click();
    links[1].click();
    finish();
    await revealing;
    links[2].click();
    await fixture.whenStable();
    expect(document.activeElement?.id).toBe('summary-first');
  });

  it('lets modified clicks follow the link and moves focus after an asynchronous reveal', async () => {
    const fixture = TestBed.createComponent(SummaryExample);
    const example = fixture.componentInstance;
    let revealCount = 0;
    example.errors.set([{
      controlId: 'summary-first',
      message: 'Enter the name',
      reveal: async () => { revealCount++; },
    }]);
    await fixture.whenStable();
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('a');
    let blockedBySummary: boolean | undefined;
    const stopNavigation = (event: Event) => {
      blockedBySummary = event.defaultPrevented;
      event.preventDefault();
    };
    fixture.nativeElement.addEventListener('click', stopNavigation, { once: true });
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
    expect(blockedBySummary).toBe(false);
    expect(revealCount).toBe(0);
    expect(new URL(link.href).hash).toBe('#summary-first');
    link.click();
    await fixture.whenStable();
    expect(revealCount).toBe(1);
    expect(document.activeElement?.id).toBe('summary-first');
  });

  it('leaves focus with another control when an outstanding reveal finishes after destruction', async () => {
    const fixture = TestBed.createComponent(SummaryExample);
    let finish!: () => void;
    const pending = new Promise<void>(resolve => { finish = resolve; });
    const outside = document.createElement('button');
    document.body.append(outside);
    try {
      fixture.componentInstance.errors.set([{
        controlId: 'summary-first', message: 'Enter the name', reveal: () => pending,
      }]);
      await fixture.whenStable();
      fixture.nativeElement.querySelector('a').click();
      fixture.destroy();
      outside.focus();
      finish();
      await pending;
      expect(document.activeElement).toBe(outside);
    } finally {
      outside.remove();
    }
  });

  it('does not focus the target when the form has cleared the error during its reveal', async () => {
    const fixture = TestBed.createComponent(SummaryExample);
    let finish!: () => void;
    const pending = new Promise<void>(resolve => { finish = resolve; });
    const example = fixture.componentInstance;
    example.errors.set([{
      controlId: 'summary-first', message: 'Enter the name', reveal: () => pending,
    }]);
    await fixture.whenStable();
    const target: HTMLInputElement = fixture.nativeElement.querySelector('#summary-first');
    const focus = vi.spyOn(target, 'focus');
    fixture.nativeElement.querySelector('a').click();
    example.errors.set([]);
    await fixture.whenStable();
    finish();
    await pending;
    expect(focus).not.toHaveBeenCalled();
  });
});
