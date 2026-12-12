import { TestBed } from '@angular/core/testing';
import { NeuJsonEditorComponent } from './neu-json-editor.component';
it('edits nested data without committing syntax errors or invalid documents', () => {
  const f = TestBed.createComponent(NeuJsonEditorComponent);
  f.componentRef.setInput('value', '{"items":[1]}');
  f.componentRef.setInput('validate', (data: { items: number[] }) =>
    data.items[0] < 0 ? 'Negative' : null,
  );
  f.detectChanges();
  const c = f.componentInstance;
  c['enter']('items');
  c['enter']('0');
  expect(c['pointer']()).toBe('/items/0');
  for (const bad of ['{', '-1']) {
    c['draft'].set(bad);
    c['apply']();
    expect(c.value()).toBe('{"items":[1]}');
    expect(c['problem']()).toBeTruthy();
  }
  c['draft'].set('3');
  c['apply']();
  expect(JSON.parse(c.value())).toEqual({ items: [3] });
  expect(c['path']()).toEqual([]);
  f.componentRef.setInput('readonly', true);
  c['draft'].set('[]');
  expect(c['problem']()).toContain('validate');
  c['apply']();
  expect(JSON.parse(c.value())).toEqual({ items: [3] });
});
it('resets drafts when the source changes and escapes JSON pointer segments', () => {
  const f = TestBed.createComponent(NeuJsonEditorComponent);
  f.componentRef.setInput('value', '{"x/y~":2}');
  f.detectChanges();
  const c = f.componentInstance;
  c['enter']('x/y~');
  expect(c['pointer']()).toBe('/x~1y~0');
  c['draft'].set('3');
  f.componentRef.setInput('value', '{}');
  f.detectChanges();
  expect(c['draft']()).toBe('{}');
});
