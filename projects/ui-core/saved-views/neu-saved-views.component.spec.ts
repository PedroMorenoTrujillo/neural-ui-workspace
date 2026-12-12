import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
import { TestBed } from '@angular/core/testing';
import { NeuSavedViewsComponent } from './neu-saved-views.component';
it('stores named snapshots, rejects duplicates, applies and removes views', () => {
  const f = TestBed.createComponent(NeuSavedViewsComponent);
  f.componentRef.setInput('value', { query: 'Madrid' });
  f.detectChanges();
  const c = f.componentInstance;
  c['name'].set('  First ');
  c['save']();
  f.componentRef.setInput('shareable', true);
  f.detectChanges();
  expect(f.nativeElement.querySelector('button[aria-label="Share First"]')).toBeTruthy();
  expect(f.nativeElement.querySelector('button[aria-label="Remove First"]')).toBeTruthy();
  c['name'].set('first');
  c['save']();
  expect(c.views()).toEqual([{ name: 'First', value: { query: 'Madrid' } }]);
  f.componentRef.setInput('value', { query: 'Paris' });
  f.detectChanges();
  let selected;
  c.applied.subscribe((v) => (selected = v.value));
  f.nativeElement.querySelectorAll('button')[1].click();
  expect(selected).toEqual({ query: 'Madrid' });
  c['remove'](0);
  expect(c.views()).toHaveLength(0);
});

for (const locale of ['es', 'en']) {
  it('announces duplicate view names and hides sharing until enabled in ' + locale, () => {
    TestBed.overrideProvider(NEURAL_LOCALE, { useValue: locale });
    const f = TestBed.createComponent(NeuSavedViewsComponent);
    f.componentRef.setInput('value', 1);
    f.detectChanges();
    const c = f.componentInstance;
    c['name'].set('Pendientes');
    c['save']();
    c['name'].set(' pendientes ');
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain(
      locale === 'es' ? 'Ese nombre ya existe' : 'This name is in use',
    );
    expect(f.nativeElement.querySelectorAll('button')).toHaveLength(3);
    f.componentRef.setInput('shareable', true);
    f.detectChanges();
    expect(f.nativeElement.querySelectorAll('button')).toHaveLength(4);
    expect(c.views()).toHaveLength(1);
  });
}
