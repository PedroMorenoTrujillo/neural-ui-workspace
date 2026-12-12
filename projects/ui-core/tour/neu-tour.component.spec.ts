import { vi } from 'vitest';
import { DOCUMENT } from '@angular/common';
import { PLATFORM_ID } from '@angular/core';
import { OverlayContainer } from '@angular/cdk/overlay';
import { TestBed } from '@angular/core/testing';
import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
import { NeuTourComponent } from './neu-tour.component';

function buttonTarget(document: Document): HTMLButtonElement {
  const button = document.createElement('button');
  button.getBoundingClientRect = () => button.hidden ? new DOMRect() : new DOMRect(20, 30, 50, 40);
  return button;
}

describe('NeuTourComponent', () => {
  it('does not open a client-only tour during server rendering', async () => {
    TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
    const target = buttonTarget(document);
    target.id = 'tour-server-target';
    const scroll = vi.fn();
    target.scrollIntoView = scroll;
    document.body.append(target);
    try {
      const fixture = TestBed.createComponent(NeuTourComponent);
      fixture.componentRef.setInput('open', true);
      fixture.componentRef.setInput('steps', [{ title: 'Target', description: 'Test', targetId: target.id }]);
      await fixture.whenStable();
      expect(document.querySelector('.neu-tour__marker')).toBeNull();
      expect(scroll).not.toHaveBeenCalled();
    } finally { target.remove(); }
  });

  it('lets a keyboard-activated Skip propose dismissal without changing the owner state', async () => {
    const fixture = TestBed.createComponent(NeuTourComponent);
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    const target = buttonTarget(document);
    target.id = 'tour-test-skip-target';
    document.body.append(target);
    try {
      fixture.componentRef.setInput('open', true);
      fixture.componentRef.setInput('steps', [{ title: 'Search', description: 'Find a task', targetId: target.id }]);
      const request = vi.fn();
      fixture.componentInstance.dismissed.subscribe(request);
      await fixture.whenStable();
      const skip = [...overlay.querySelectorAll('button')].find(button => button.textContent?.trim() === 'Skip')!;
      skip.focus();
      skip.click();
      expect(request).toHaveBeenCalledOnce();
      expect(fixture.componentInstance.open()).toBe(true);
    } finally {
      target.remove();
      fixture.destroy();
    }
  });

  it('anchors late targets and proposes navigation and Escape dismissal', async () => {
    const fixture = TestBed.createComponent(NeuTourComponent);
    const document = TestBed.inject(DOCUMENT);
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    const target = buttonTarget(document);
    target.id = 'tour-test-target';
    fixture.componentRef.setInput('steps', [
      { title: 'First step', description: 'Explore the first action.', targetId: target.id },
      { title: 'Next step', description: 'Explore the next action.', targetId: target.id },
    ]);
    fixture.componentRef.setInput('open', true);
    const missing: string[] = [];
    const indexes: number[] = [];
    const dismissed: boolean[] = [];
    fixture.componentInstance.targetMissing.subscribe((id) => missing.push(id));
    fixture.componentInstance.indexChange.subscribe((index) => indexes.push(index));
    fixture.componentInstance.dismissed.subscribe(() => dismissed.push(true));

    try {
      await fixture.whenStable();
      expect(missing).toEqual([target.id]);
      document.body.append(target);
      await new Promise((resolve) => setTimeout(resolve, 0));
      await fixture.whenStable();
      const dialog = overlay.querySelector<HTMLElement>('[role=dialog]');
      expect(dialog?.textContent).toContain('First step');
      expect(overlay.querySelector('.neu-tour__marker')).toBeTruthy();
      [...(dialog?.querySelectorAll('button') ?? [])]
        .find((button) => button.textContent?.trim() === 'Next')
        ?.click();
      expect(indexes).toEqual([1]);
      expect(fixture.componentInstance.index()).toBe(0);

      dialog?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
      expect(dismissed).toEqual([]);
      dialog?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(dismissed).toEqual([true]);
      expect(fixture.componentInstance.open()).toBe(true);
    } finally {
      fixture.destroy();
      target.remove();
    }
  });
});

describe('NeuTourComponent localized lifecycle', () => {
  it('uses Spanish actions, follows controlled navigation, completes and restores focus', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: NEURAL_LOCALE, useValue: 'es-ES' }] });
    const fixture = TestBed.createComponent(NeuTourComponent);
    const document = TestBed.inject(DOCUMENT);
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    const trigger = buttonTarget(document);
    trigger.id = 'tour-localized-target';
    document.body.append(trigger);
    trigger.focus();
    fixture.componentRef.setInput('steps', [
      { title: 'Primero', description: 'Descripción inicial', targetId: trigger.id },
      { title: 'Segundo', description: 'Descripción final', targetId: trigger.id },
    ]);
    fixture.componentRef.setInput('open', true);
    const indexes: number[] = [];
    let completed = 0;
    fixture.componentInstance.indexChange.subscribe((index) => indexes.push(index));
    fixture.componentInstance.completed.subscribe(() => completed++);
    const action = (label: string) =>
      [...overlay.querySelectorAll('button')].find(
        (button) => button.textContent?.trim() === label,
      )!;
    try {
      await fixture.whenStable();
      expect(action('Omitir')).toBeTruthy();
      action('Siguiente').click();
      expect(indexes).toEqual([1]);
      fixture.componentRef.setInput('index', 1);
      await fixture.whenStable();
      expect(overlay.querySelector('h2')?.textContent).toBe('Segundo');
      action('Anterior').click();
      expect(indexes).toEqual([1, 0]);
      action('Terminar').click();
      expect(completed).toBe(1);
      fixture.componentRef.setInput('open', false);
      await fixture.whenStable();
      expect(overlay.querySelector('[role=dialog]')).toBeNull();
      expect(document.activeElement).toBe(trigger);
    } finally {
      fixture.destroy();
      trigger.remove();
    }
  });

  it('closes when a target disappears and reopens when a replacement is inserted', async () => {
    const fixture = TestBed.createComponent(NeuTourComponent);
    const document = TestBed.inject(DOCUMENT);
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    const target = buttonTarget(document);
    target.id = 'tour-replaced-target';
    document.body.append(target);
    fixture.componentRef.setInput('steps', [
      { title: 'Step', description: 'Description', targetId: target.id },
    ]);
    fixture.componentRef.setInput('open', true);
    const missing: string[] = [];
    fixture.componentInstance.targetMissing.subscribe((id) => missing.push(id));
    try {
      await fixture.whenStable();
      expect(overlay.querySelector('[role=dialog]')).toBeTruthy();
      target.remove();
      await new Promise((resolve) => setTimeout(resolve, 0));
      await fixture.whenStable();
      expect(missing).toEqual([target.id]);
      expect(overlay.querySelector('[role=dialog]')).toBeNull();
      document.body.append(target);
      await new Promise((resolve) => setTimeout(resolve, 0));
      await fixture.whenStable();
      expect(overlay.querySelector('[role=dialog]')).toBeTruthy();
    } finally {
      fixture.destroy();
      target.remove();
    }
  });
});

describe('NeuTourComponent target resizing', () => {
  it('pauses and reports a hidden target, then reanchors when it becomes visible', async () => {
    const fixture = TestBed.createComponent(NeuTourComponent);
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    const target = buttonTarget(document);
    target.id = 'tour-hidden-target';
    document.body.append(target);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('steps', [{ title: 'Target', description: 'Description', targetId: target.id }]);
    const missing = vi.fn();
    fixture.componentInstance.targetMissing.subscribe(missing);
    const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    try {
      await fixture.whenStable();
      expect(overlay.querySelector('[role=dialog]')).not.toBeNull();
      target.hidden = true;
      await frame();
      await fixture.whenStable();
      expect(overlay.querySelector('[role=dialog]')).toBeNull();
      expect(overlay.querySelector('.neu-tour__marker')).toBeNull();
      expect(missing).toHaveBeenCalledExactlyOnceWith(target.id);
      await frame();
      expect(missing).toHaveBeenCalledOnce();

      target.hidden = false;
      await frame();
      await fixture.whenStable();
      expect(overlay.querySelector('[role=dialog]')).not.toBeNull();
      expect(overlay.querySelector<HTMLElement>('.neu-tour__marker')?.style.left).toBe('20px');
      expect(fixture.componentInstance.open()).toBe(true);
    } finally {
      fixture.destroy();
      target.remove();
    }
  });

  it('moves the highlight with an unchanged target and stops tracking it on close', async () => {
    const fixture = TestBed.createComponent(NeuTourComponent);
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    const target = document.createElement('button');
    target.id = 'tour-moving-target';
    document.body.append(target);
    let left = 20;
    let top = 30;
    const measure = vi.spyOn(target, 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(left, top, 50, 40),
    );
    fixture.componentRef.setInput('steps', [
      { title: 'Moving target', description: 'Description', targetId: target.id },
    ]);
    fixture.componentRef.setInput('open', true);
    const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    try {
      await fixture.whenStable();
      const marker = overlay.querySelector<HTMLElement>('.neu-tour__marker')!;
      expect(marker.style.top).toBe('30px');

      left = 44;
      top = 82;
      await frame();
      await fixture.whenStable();
      expect(marker.style.left).toBe('44px');
      expect(marker.style.top).toBe('82px');
      expect(marker.style.width).toBe('50px');

      fixture.componentRef.setInput('open', false);
      await fixture.whenStable();
      measure.mockClear();
      await frame();
      expect(measure).not.toHaveBeenCalled();
    } finally {
      fixture.destroy();
      target.remove();
    }
  });

  it('updates the highlight and disconnects its resize observer on close', async () => {
    const document = TestBed.inject(DOCUMENT);
    let resized: (() => void) | undefined;
    const observe = vi.fn();
    const disconnect = vi.fn();
    const original = document.defaultView!.ResizeObserver;
    document.defaultView!.ResizeObserver = class {
      constructor(callback: () => void) {
        resized = callback;
      }
      observe = observe;
      unobserve = vi.fn();
      disconnect = disconnect;
    } as unknown as typeof ResizeObserver;
    const target = document.createElement('button');
    target.id = 'tour-resize-target';
    document.body.append(target);
    let width = 50;
    vi.spyOn(target, 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(20, 30, width, 40),
    );
    const fixture = TestBed.createComponent(NeuTourComponent);
    fixture.componentRef.setInput('steps', [
      { title: 'Resize', description: 'Description', targetId: target.id },
    ]);
    fixture.componentRef.setInput('open', true);
    try {
      await fixture.whenStable();
      expect(observe).toHaveBeenCalledWith(target);
      const overlay = TestBed.inject(OverlayContainer).getContainerElement();
      expect(overlay.querySelector<HTMLElement>('.neu-tour__marker')?.style.width).toBe('50px');
      expect(overlay.querySelector('.neu-tour__marker')?.parentElement?.classList.contains('cdk-overlay-backdrop')).toBe(true);
      const pane = overlay.querySelector<HTMLElement>('.cdk-overlay-pane')!;
      vi.spyOn(pane, 'getBoundingClientRect').mockReturnValue(new DOMRect(4, 8, 200, 100));
      width = 250;
      resized!();
      await fixture.whenStable();
      expect(overlay.querySelector<HTMLElement>('.neu-tour__marker')?.style.width).toBe('250px');
      expect(overlay.querySelector<HTMLElement>('.neu-tour__marker')?.style.left).toBe('20px');
      expect(overlay.querySelector<HTMLElement>('.neu-tour__marker')?.style.top).toBe('30px');
      const beforeClose = disconnect.mock.calls.length;
      fixture.componentRef.setInput('open', false);
      await fixture.whenStable();
      expect(disconnect.mock.calls.length).toBeGreaterThan(beforeClose);
    } finally {
      fixture.destroy();
      expect(() => resized?.()).not.toThrow();
      target.remove();
      document.defaultView!.ResizeObserver = original;
    }
  });

  it('scrolls an obscured target back into view when the viewport resizes', async () => {
    const document = TestBed.inject(DOCUMENT);
    const window = document.defaultView!;
    const fixture = TestBed.createComponent(NeuTourComponent);
    const target = document.createElement('button');
    target.id = 'tour-viewport-target';
    document.body.append(target);
    const scroll = vi.fn();
    target.scrollIntoView = scroll;
    const geometry = vi.spyOn(target, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 30, 40, 40));
    fixture.componentRef.setInput('steps', [
      { title: 'Target', description: 'Description', targetId: target.id },
    ]);
    fixture.componentRef.setInput('open', true);
    try {
      await fixture.whenStable();
      scroll.mockClear();
      window.dispatchEvent(new Event('resize'));
      expect(scroll).not.toHaveBeenCalled();

      for (const position of [
        new DOMRect(20, -10, 40, 40),
        new DOMRect(20, window.innerHeight - 20, 40, 40),
        new DOMRect(-10, 30, 40, 40),
        new DOMRect(window.innerWidth - 20, 30, 40, 40),
      ]) {
        geometry.mockReturnValue(position);
        window.dispatchEvent(new Event('resize'));
        expect(scroll).toHaveBeenCalledExactlyOnceWith({ block: 'nearest', inline: 'nearest' });
        scroll.mockClear();
      }

      target.remove();
      await new Promise(resolve => setTimeout(resolve, 0));
      await fixture.whenStable();
      window.dispatchEvent(new Event('resize'));
      expect(scroll).not.toHaveBeenCalled();
    } finally {
      fixture.destroy();
      target.remove();
    }
  });
});
