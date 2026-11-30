import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NeuDetailItemComponent, NeuDetailListComponent } from './neu-detail-list.component';

@Component({
  imports: [NeuDetailItemComponent, NeuDetailListComponent],
  template: `
    <neu-detail-list ariaLabel="Pedido" [columns]="columns()">
      <div neu-detail-item label="Estado"><strong>Entregado</strong></div>
      <div neu-detail-item label="Referencia"><a href="/pedidos/42">42</a></div>
    </neu-detail-list>
  `,
})
class DetailListHost {
  readonly columns = signal(2);
}

describe('NeuDetailListComponent', () => {
  it('uses native term and value groups and preserves interactive projected content', () => {
    const fixture = TestBed.createComponent(DetailListHost);
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    const list = host.querySelector('dl')!;
    expect(list.getAttribute('aria-label')).toBe('Pedido');
    expect(Array.from(list.children, ({ tagName }) => tagName)).toEqual(['DIV', 'DIV']);
    expect(Array.from(list.querySelectorAll('dt'), ({ textContent }) => textContent)).toEqual([
      'Estado',
      'Referencia',
    ]);
    expect(list.querySelector('dd strong')?.textContent).toBe('Entregado');
    expect(list.querySelector('dd a')?.getAttribute('href')).toBe('/pedidos/42');
  });

  it('limits the requested column count to the supported range', () => {
    const fixture = TestBed.createComponent(DetailListHost);
    const host: HTMLElement = fixture.nativeElement;
    for (const [columns, expected] of [[0, '1'], [3, '3'], [16, '4'], [NaN, '2']] as const) {
      fixture.componentInstance.columns.set(columns);
      fixture.detectChanges();
      expect(host.querySelector('dl')?.style.getPropertyValue('--neu-detail-columns')).toBe(expected);
    }
  });
});
