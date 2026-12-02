import { TestBed } from '@angular/core/testing';
import { NeuTableActiveEditorComponent } from './neu-table-active-editor.component';

async function setup(value: unknown = null) {
  const fixture = TestBed.createComponent(NeuTableActiveEditorComponent);
  const commit = vi.fn();
  const cancel = vi.fn();
  const setValue = vi.fn();
  for (const [name, input] of Object.entries({
    editorId: 'active-editor', label: 'Name', value, errors: [], pending: false,
    commitOnBlur: true, commit, cancel, setValue,
  })) fixture.componentRef.setInput(name, input);
  await fixture.whenStable();
  const host: HTMLElement = fixture.nativeElement;
  const input = host.querySelector('input')!;
  const [save, discard] = host.querySelectorAll('button');
  return { fixture, input, save, discard, commit, cancel, setValue };
}

describe('NeuTableActiveEditor', () => {
  it('lets the user focus and activate Cancel without committing on blur', async () => {
    const { input, save, discard, commit, cancel } = await setup();
    expect(input.value).toBe('');
    input.focus();
    expect(discard.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))).toBe(false);
    save.focus();
    discard.focus();
    await Promise.resolve();
    expect(commit).not.toHaveBeenCalled();
    discard.click();
    expect(cancel).toHaveBeenCalledWith('consumer');
    expect(commit).not.toHaveBeenCalled();
  });

  it('emits the typed value and commits on Enter or on leaving the editor', async () => {
    const { input, save, commit, setValue } = await setup(42);
    expect(input.value).toBe('42');
    input.focus();
    input.value = '43';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(setValue).toHaveBeenCalledWith('43');
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    expect(input.dispatchEvent(enter)).toBe(false);
    expect(commit).toHaveBeenCalledTimes(1);
    save.focus();
    save.blur();
    await Promise.resolve();
    expect(commit).toHaveBeenCalledTimes(2);
  });

  it('discards a scheduled blur when focus returns or the editor is removed', async () => {
    const { fixture, input, commit } = await setup();
    input.focus();
    input.blur();
    input.focus();
    await Promise.resolve();
    expect(commit).not.toHaveBeenCalled();
    input.blur();
    fixture.destroy();
    await Promise.resolve();
    expect(commit).not.toHaveBeenCalled();
  });
});
