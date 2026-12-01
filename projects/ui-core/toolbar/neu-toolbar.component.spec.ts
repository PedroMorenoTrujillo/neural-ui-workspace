import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { NeuToolbarComponent, type NeuToolbarAction } from './neu-toolbar.component';

@Component({
  imports: [NeuToolbarComponent],
  template: `<neu-toolbar dir="rtl">
    <button neu-toolbar-start id="first">First</button>
    <button neu-toolbar-start id="second">Second</button>
    <span neu-toolbar-center>Title</span>
    <button neu-toolbar-end id="last">Last</button>
    <button neu-toolbar-secondary id="secondary">Secondary</button>
  </neu-toolbar>`,
})
class ToolbarHost {}

function mk() {
  return TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
}

describe('NeuToolbarComponent', () => {
  beforeEach(() => mk().compileComponents());

  it('should render', async () => {
    const f = TestBed.createComponent(NeuToolbarComponent);
    f.detectChanges();
    await f.whenStable();
    expect(f.nativeElement.classList).toContain('neu-toolbar');
  });

  it('should apply md size class by default', async () => {
    const f = TestBed.createComponent(NeuToolbarComponent);
    f.detectChanges();
    await f.whenStable();
    expect(f.nativeElement.classList).toContain('neu-toolbar--md');
  });

  it('should apply sm size class', async () => {
    const f = TestBed.createComponent(NeuToolbarComponent);
    f.componentRef.setInput('size', 'sm');
    f.detectChanges();
    await f.whenStable();
    expect(f.nativeElement.classList).toContain('neu-toolbar--sm');
  });

  it('should apply lg size class', async () => {
    const f = TestBed.createComponent(NeuToolbarComponent);
    f.componentRef.setInput('size', 'lg');
    f.detectChanges();
    await f.whenStable();
    expect(f.nativeElement.classList).toContain('neu-toolbar--lg');
  });

  it('should apply shadow class', async () => {
    const f = TestBed.createComponent(NeuToolbarComponent);
    f.componentRef.setInput('shadow', true);
    f.detectChanges();
    await f.whenStable();
    expect(f.nativeElement.classList).toContain('neu-toolbar--shadow');
  });

  it('should apply bordered class', async () => {
    const f = TestBed.createComponent(NeuToolbarComponent);
    f.componentRef.setInput('bordered', true);
    f.detectChanges();
    await f.whenStable();
    expect(f.nativeElement.classList).toContain('neu-toolbar--bordered');
  });

  it('should apply brand solid classes', async () => {
    const f = TestBed.createComponent(NeuToolbarComponent);
    f.componentRef.setInput('tone', 'brand');
    f.componentRef.setInput('variant', 'solid');
    f.detectChanges();
    await f.whenStable();
    expect(f.nativeElement.classList).toContain('neu-toolbar--brand');
    expect(f.nativeElement.classList).toContain('neu-toolbar--solid');
  });

  it('should render the three section slots', async () => {
    const f = TestBed.createComponent(NeuToolbarComponent);
    f.detectChanges();
    await f.whenStable();
    expect(f.nativeElement.querySelector('.neu-toolbar__section--start')).toBeTruthy();
    expect(f.nativeElement.querySelector('.neu-toolbar__section--center')).toBeTruthy();
    expect(f.nativeElement.querySelector('.neu-toolbar__section--end')).toBeTruthy();
  });

  it('preserves projected action order and native keyboard ownership in RTL', () => {
    const fixture = TestBed.createComponent(ToolbarHost);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const toolbar = root.querySelector('neu-toolbar')!;
    expect(toolbar.getAttribute('dir')).toBe('rtl');
    expect([...toolbar.querySelectorAll('.neu-toolbar__section--start button')].map((button) => button.id))
      .toEqual(['first', 'second']);
    expect(toolbar.querySelector('.neu-toolbar__section--center')?.textContent).toContain('Title');
    expect(toolbar.querySelector('.neu-toolbar__section--end button')?.id).toBe('last');
    expect(toolbar.querySelector('.neu-toolbar__section--secondary button')?.id).toBe('secondary');
    expect([...toolbar.querySelectorAll('button')].every((button) => button.getAttribute('tabindex') === null)).toBe(true);
    expect(toolbar.getAttribute('role')).toBeNull();
  });
});

describe('NeuToolbarComponent managed actions', () => {
  const actions: readonly NeuToolbarAction[] = [
    { id: 'print', label: 'Print' },
    { id: 'create', label: 'Create', priority: 10 },
    { id: 'export', label: 'Export', priority: 2 },
    { id: 'disabled', label: 'Disabled', disabled: true },
  ];

  function toolbar({ observer = true, gap = '8px' } = {}) {
    let resized: ResizeObserverCallback | undefined;
    const disconnect = vi.fn();
    vi.stubGlobal('ResizeObserver', observer ? class {
      constructor(callback: ResizeObserverCallback) { resized = callback; }
      observe() {}
      disconnect() { disconnect(); }
    } : undefined);

    const fixture = TestBed.createComponent(NeuToolbarComponent);
    fixture.componentRef.setInput('actions', actions);
    fixture.componentRef.setInput('moreActionsLabel', 'Other actions');
    const selected: string[] = [];
    fixture.componentInstance.actionSelected.subscribe(({ id }) => selected.push(id));
    fixture.detectChanges();

    const root: HTMLElement = fixture.nativeElement;
    const group = root.querySelector<HTMLElement>('.neu-toolbar__actions')!;
    const more = root.querySelector<HTMLElement>('.neu-toolbar__more')!;
    const trigger = more.querySelector<HTMLButtonElement>('button')!;
    const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('.neu-toolbar__action'));
    let available = 300;
    group.style.columnGap = gap;
    Object.defineProperty(group, 'clientWidth', { get: () => available });
    Object.defineProperty(more, 'offsetWidth', { get: () => 40 });
    for (const button of buttons) {
      Object.defineProperty(button, 'offsetWidth', { get: () => 60 });
    }

    return {
      fixture,
      selected,
      trigger,
      buttons,
      disconnect,
      resize(width: number, beforeRender?: () => void) {
        available = width;
        if (observer) resized?.([], {} as ResizeObserver);
        else fixture.componentRef.setInput('actions', [...actions]);
        beforeRender?.();
        fixture.detectChanges();
      },
      visible() {
        return buttons.filter((button) => !button.hasAttribute('inert')).map((button) => button.textContent?.trim());
      },
    };
  }

  beforeEach(() => mk().compileComponents());
  afterEach(() => vi.unstubAllGlobals());

  it('uses the action group width to preserve priority and original display order', () => {
    const t = toolbar();
    t.resize(300);
    expect(t.visible()).toEqual(['Print', 'Create', 'Export', 'Disabled']);
    expect(t.trigger.closest('[inert]')).not.toBeNull();
    t.resize(196);
    expect(t.visible()).toEqual(['Create', 'Export']);
    expect(t.trigger.closest('[inert]')).toBeNull();
    t.resize(88);
    expect(t.visible()).toEqual([]);
    expect(t.trigger.textContent?.trim()).toBe('Other actions');
    t.resize(300);
    expect(t.visible()).toEqual(['Print', 'Create', 'Export', 'Disabled']);
    t.fixture.destroy();
    expect(t.disconnect).toHaveBeenCalled();
  });

  it('transfers focus to the overflow trigger when the focused action moves there', () => {
    const t = toolbar();
    t.resize(300);
    t.buttons[0]!.focus();
    expect(document.activeElement).toBe(t.buttons[0]);
    t.resize(196);
    expect(document.activeElement).toBe(t.trigger);
    t.resize(300);
    expect(document.activeElement).toBe(t.buttons[0]);
  });

  it('opens the menu from the keyboard, excludes disabled activation and emits the same event', async () => {
    const t = toolbar();
    t.resize(196);
    t.buttons[1]!.click();
    t.buttons[0]!.click(); // The measurement element is inert and cannot dispatch the action.
    t.trigger.focus();
    t.trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    t.fixture.detectChanges();
    await t.fixture.whenStable();
    const items = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
    expect(items.map((item) => item.textContent?.trim())).toEqual(['Print', 'Disabled']);
    expect(document.activeElement).toBe(items[0]);
    items[1]!.click();
    items[0]!.click();
    t.fixture.detectChanges();
    await t.fixture.whenStable();
    expect(t.selected).toEqual(['create', 'print']);
    expect(document.activeElement).toBe(t.trigger);
  });

  it('restores focus to a menu action that moves inline while the trigger stays visible', async () => {
    const t = toolbar();
    t.resize(196);
    t.trigger.click();
    t.fixture.detectChanges();
    await t.fixture.whenStable();
    expect(document.activeElement?.textContent?.trim()).toBe('Print');

    t.resize(250);
    await t.fixture.whenStable();
    expect(t.visible()).toEqual(['Print', 'Create', 'Export']);
    expect(t.trigger.closest('[inert]')).toBeNull();
    expect(t.trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(t.buttons[0]);
  });

  it('recomputes after an input update when ResizeObserver is unavailable', async () => {
    const t = toolbar({ observer: false, gap: 'normal' });
    t.resize(195);
    await t.fixture.whenStable();
    expect(t.visible()).toEqual(['Create', 'Export']);
    t.resize(300);
    await t.fixture.whenStable();
    expect(t.visible()).toEqual(['Print', 'Create', 'Export', 'Disabled']);
  });

  it('leaves a popup open when measurements have changed without moving any action', async () => {
    const t = toolbar();
    t.resize(196);
    t.trigger.click();
    t.fixture.detectChanges();
    await t.fixture.whenStable();
    expect(document.activeElement?.textContent?.trim()).toBe('Print');

    t.resize(200);
    await t.fixture.whenStable();
    expect(t.trigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement?.textContent?.trim()).toBe('Print');
  });

  it('keeps focus outside the group if the user moved it before the resize rendered', () => {
    const t = toolbar();
    const outside = document.createElement('button');
    document.body.append(outside);
    try {
      t.buttons[0]!.focus();
      t.resize(196, () => outside.focus());
      expect(t.visible()).toEqual(['Create', 'Export']);
      expect(document.activeElement).toBe(outside);
    } finally {
      outside.remove();
    }
  });

  it('ignores a stale menu item that was removed from the managed actions', async () => {
    const t = toolbar();
    t.resize(196);
    t.trigger.click();
    t.fixture.detectChanges();
    await t.fixture.whenStable();
    const item = document.activeElement as HTMLButtonElement;
    expect(item.textContent?.trim()).toBe('Print');

    t.fixture.componentRef.setInput('actions', actions.filter(({ id }) => id !== 'print'));
    item.click();
    t.fixture.detectChanges();
    await t.fixture.whenStable();
    expect(t.selected).toEqual([]);
  });
});
