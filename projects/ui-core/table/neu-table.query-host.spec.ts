import { makeStateKey, PLATFORM_ID, TransferState } from '@angular/core';
import { DeferBlockBehavior, DeferBlockState, TestBed } from '@angular/core/testing';
import { NeuTableQueryHostComponent } from './internal/features/query-controls/neu-table-query-host.component';
import type { TableQueryControls } from './internal/features/query-controls/neu-table-query-controls.component';

describe('Table optional query controls', () => {
  it('renders a Neural disclosure with a chevron, accessible state and no text symbol', async () => {
    TestBed.configureTestingModule({ imports: [NeuTableQueryHostComponent] });
    const fixture = TestBed.createComponent(NeuTableQueryHostComponent);
    const activate = vi.fn();
    fixture.componentRef.setInput('controls', { toggle: { expanded: false, label: 'Expand order 1', controls: null, activate } });
    fixture.detectChanges();
    await fixture.whenStable();
    const button = fixture.nativeElement.querySelector('button[neu-button]') as HTMLButtonElement;
    expect(button.getAttribute('aria-label')).toBe('Expand order 1');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.hasAttribute('aria-controls')).toBe(false);
    expect(button.querySelector('svg')).not.toBeNull();
    expect(button.textContent?.trim()).toBe('');
    button.click();
    expect(activate).toHaveBeenCalledTimes(1);
    fixture.componentRef.setInput('controls', { toggle: { expanded: true, label: 'Collapse order 1', controls: 'detail-1', content: 'Order 1', activate } });
    await fixture.whenStable();
    expect(button.getAttribute('aria-controls')).toBe('detail-1');
    expect(button.querySelector('svg.expanded')).not.toBeNull();
    expect(button.textContent).toContain('Order 1');
  });

  it('renders CSR controls without requiring hydration or emitting a hydration warning', async () => {
    const warn = vi.spyOn(console, 'warn');
    TestBed.configureTestingModule({ imports: [NeuTableQueryHostComponent] });
    const fixture = TestBed.createComponent(NeuTableQueryHostComponent);
    fixture.componentRef.setInput('controls', {
      search: {
        appliedValue: 'Ada',
        immediate: false,
        propose() {},
      },
    } satisfies TableQueryControls);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('input[type="search"]').value).toBe('Ada');
    expect(
      warn.mock.calls.some((args) => args.some((value) => String(value).includes('NG0508'))),
    ).toBe(false);
    warn.mockRestore();
  });

  it('loads controlled Neural selection without loading query controls', async () => {
    TestBed.configureTestingModule({ imports: [NeuTableQueryHostComponent] });
    const fixture = TestBed.createComponent(NeuTableQueryHostComponent);
    const activate = vi.fn();
    const enter = vi.fn();
    fixture.componentRef.setInput('controls', { selection: {
      checked: false, indeterminate: true, disabled: false,
      ariaLabel: 'Select all rows', activate, enter,
    } });
    fixture.detectChanges();
    await fixture.whenStable();
    const input = fixture.nativeElement.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(input.getAttribute('aria-label')).toBe('Select all rows');
    expect(input.indeterminate).toBe(true);
    input.click();
    expect(activate).toHaveBeenCalledTimes(1);
    expect(input.checked).toBe(false);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(enter).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.querySelector('neu-table-query-controls')).toBeNull();
  });

  it('only transfers the hydration flag after SSR rendered a deferred control', async () => {
    TestBed.configureTestingModule({
      imports: [NeuTableQueryHostComponent],
      providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
      deferBlockBehavior: DeferBlockBehavior.Manual,
    });
    const fixture = TestBed.createComponent(NeuTableQueryHostComponent);
    fixture.componentRef.setInput('controls', {
      toggle: { expanded: false, label: 'Expand', controls: null, activate: vi.fn() },
    });
    fixture.detectChanges();
    const state = TestBed.inject(TransferState);
    const key = makeStateKey<boolean>('neu-table-query-controls-ssr');
    expect(state.hasKey(key)).toBe(false);
    const [block] = await fixture.getDeferBlocks();
    await block.render(DeferBlockState.Complete);
    expect(state.get(key, false)).toBe(true);
  });

  it('keeps restored selection controls operable with a rejected selection', async () => {
    TestBed.configureTestingModule({
      imports: [NeuTableQueryHostComponent],
      deferBlockBehavior: DeferBlockBehavior.Manual,
    });
    const state = TestBed.inject(TransferState);
    state.set(makeStateKey<boolean>('neu-table-query-controls-ssr'), true);
    state.set(makeStateKey<boolean>('neu-table-checkbox-ssr'), true);
    const fixture = TestBed.createComponent(NeuTableQueryHostComponent);
    const activate = vi.fn();
    const enter = vi.fn();
    fixture.componentRef.setInput('controls', {
      selection: { checked: false, indeterminate: true, disabled: false, ariaLabel: 'Select all loaded rows', activate, enter },
    });
    fixture.detectChanges();

    const [hostBlock] = await fixture.getDeferBlocks();
    await hostBlock.render(DeferBlockState.Complete);
    const [checkboxBlock] = await hostBlock.getDeferBlocks();
    await checkboxBlock.render(DeferBlockState.Complete);

    const input = fixture.nativeElement.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(input.getAttribute('aria-label')).toBe('Select all loaded rows');
    input.click();
    expect(activate).toHaveBeenCalledTimes(1);
    expect(input.checked).toBe(false);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(enter).toHaveBeenCalledTimes(1);
  });

  it('restores a parent-owned search value when the server rendered query controls', async () => {
    TestBed.configureTestingModule({
      imports: [NeuTableQueryHostComponent],
      deferBlockBehavior: DeferBlockBehavior.Manual,
    });
    TestBed.inject(TransferState).set(makeStateKey<boolean>('neu-table-query-controls-ssr'), true);
    const fixture = TestBed.createComponent(NeuTableQueryHostComponent);
    const propose = vi.fn();
    fixture.componentRef.setInput('controls', {
      search: { appliedValue: 'Design', immediate: false, propose },
    } satisfies TableQueryControls);
    fixture.detectChanges();

    const [block] = await fixture.getDeferBlocks();
    await block.render(DeferBlockState.Complete);

    const input = fixture.nativeElement.querySelector('input[type="search"]') as HTMLInputElement;
    expect(input.value).toBe('Design');
    input.focus();
    input.value = 'Draft';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(input.value).toBe('Design');
    expect(propose).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('neu-table-checkbox')).toBeNull();
  });
});
