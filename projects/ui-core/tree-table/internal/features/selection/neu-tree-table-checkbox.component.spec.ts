import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { NeuCheckboxComponent } from '@neural-ui/core/checkbox';
import { NeuTreeTableCheckboxComponent } from './neu-tree-table-checkbox.component';

describe('TreeTable controlled checkbox', () => {
  it('restores the applied mixed value without proposing selection when a checkbox model changes without a gesture', () => {
    const fixture = TestBed.createComponent(NeuTreeTableCheckboxComponent);
    const activate = vi.fn();
    fixture.componentInstance.activate.subscribe(activate);
    fixture.componentRef.setInput('indeterminate', true);
    fixture.detectChanges();
    const control = fixture.debugElement.query(By.directive(NeuCheckboxComponent)).componentInstance as NeuCheckboxComponent;
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    input.indeterminate = false;
    control.checked.set(true);

    expect(activate).not.toHaveBeenCalled();
    expect(control.checked()).toBe(false);
    expect(input.checked).toBe(false);
    expect(input.indeterminate).toBe(true);
  });
});
