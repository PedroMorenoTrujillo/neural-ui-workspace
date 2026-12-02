import { Component, signal, viewChild } from '@angular/core';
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
});
