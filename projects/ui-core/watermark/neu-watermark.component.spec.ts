import { TestBed } from '@angular/core/testing';
import { NeuWatermarkComponent } from './neu-watermark.component';
it('scopes each decorative pattern and treats markup as plain text', () => {
  const fixtures = [1, 2].map(() => {
    const f = TestBed.createComponent(NeuWatermarkComponent);
    f.componentRef.setInput('text', '<b>Draft</b>');
    f.componentRef.setInput('opacity', 5);
    f.detectChanges();
    return f;
  });
  const [first, second] = fixtures.map((f) => f.nativeElement.querySelector('svg'));
  expect(first.querySelector('text').textContent.trim()).toBe('<b>Draft</b>');
  expect(first.querySelector('b')).toBeNull();
  expect(first.getAttribute('aria-hidden')).toBe('true');
  expect(first.style.opacity).toBe('1');
  expect(first.querySelector('pattern').id).not.toBe(second.querySelector('pattern').id);
  fixtures[0].componentRef.setInput('text', '');
  fixtures[0].detectChanges();
  expect(fixtures[0].nativeElement.querySelector('svg')).toBeNull();
});
