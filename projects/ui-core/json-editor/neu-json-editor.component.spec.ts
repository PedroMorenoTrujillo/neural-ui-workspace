import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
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

for (const locale of ['es', 'en']) {
  it('navigates, formats and commits the root in ' + locale, () => {
    TestBed.overrideProvider(NEURAL_LOCALE, { useValue: locale });
    const f = TestBed.createComponent(NeuJsonEditorComponent);
    const c = f.componentInstance;
    f.componentRef.setInput('value', '{"":{"child":true}}');
    f.detectChanges();
    c['enter']('');
    f.detectChanges();
    expect(c['keys']()).toEqual(['child']);
    c['enter']('child');
    expect(c['keys']()).toEqual([]);
    c['up']();
    c['up']();
    expect(c['pointer']()).toBe('');
    c['draft'].set('{');
    c['format']();
    c['enter']('');
    expect(c['problem']()).toContain(locale === 'es' ? 'no válido' : 'Invalid');
    expect(c['pointer']()).toBe('');
    c['draft'].set('{"n":1}');
    c['format']();
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain(locale === 'es' ? 'Descartar' : 'Discard');
    c['apply']();
    expect(c.value()).toBe(JSON.stringify({ n: 1 }, null, 2));
    expect(c['dirty']()).toBe(false);
    f.componentRef.setInput('readonly', true);
    f.detectChanges();
    c['draft'].set('{"n":2}');
    c['format']();
    expect(c['draft']()).toBe('{"n":2}');
    expect(f.nativeElement.textContent).not.toContain(
      locale === 'es' ? 'Aplicar cambios' : 'Apply changes',
    );
  });
}
it('guards invalid input and throwing validators in Spanish', () => {
  TestBed.overrideProvider(NEURAL_LOCALE, { useValue: 'es' });
  const f = TestBed.createComponent(NeuJsonEditorComponent);
  f.componentRef.setInput('value', '{');
  f.detectChanges();
  const c = f.componentInstance;
  expect(c['keys']()).toEqual([]);
  c['draft'].set('{}');
  f.componentRef.setInput('validate', () => {
    throw new Error('schema');
  });
  f.detectChanges();
  c['apply']();
  expect(c['problem']()).toContain('validar');
  expect(c.value()).toBe('{');
});
