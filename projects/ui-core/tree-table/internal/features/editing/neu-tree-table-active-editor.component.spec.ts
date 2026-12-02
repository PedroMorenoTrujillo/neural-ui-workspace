import { TestBed } from '@angular/core/testing';
import { NeuTreeTableActiveEditorComponent } from './neu-tree-table-active-editor.component';

describe('TreeTable active editor', () => {
  it('renders missing values as empty and retains applied numeric zero', () => {
    const fixture = TestBed.createComponent(NeuTreeTableActiveEditorComponent);
    const propose = vi.fn();
    for (const [name, value] of Object.entries({
      editorId: 'quantity', label: 'Quantity', setValue: propose, commit() {}, cancel() {},
    })) {
      fixture.componentRef.setInput(name, value);
    }

    for (const [value, expected] of [[null, ''], [undefined, ''], [0, '0']]) {
      fixture.componentRef.setInput('value', value);
      fixture.detectChanges();
      const input = fixture.nativeElement.querySelector('#quantity') as HTMLInputElement;
      expect(input.value).toBe(expected);
    }
    expect(propose).not.toHaveBeenCalled();
  });
});
