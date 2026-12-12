import { TestBed } from '@angular/core/testing';
import { NeuDataImporterComponent } from './neu-data-importer.component';

describe('Data importer', () => {
  function setup() {
    const f = TestBed.createComponent(NeuDataImporterComponent);
    f.componentRef.setInput('columns', [
      { key: 'name', label: 'Name', required: true },
      {
        key: 'qty',
        label: 'Quantity',
        validate: (value: string) => (Number(value) > 0 ? null : 'Invalid'),
      },
    ]);
    f.detectChanges();
    return f.componentInstance;
  }
  const csv = (text: string) =>
    ({ name: 'rows.csv', size: text.length, text: async () => text }) as File;
  it('maps headers, previews and commits only valid rows', async () => {
    const c = setup();
    const results: unknown[] = [];
    c.imported.subscribe((e) => results.push(e));
    await c['load']([csv('User;Quantity\n"A;B";2')]);
    c['confirm']();
    expect(results).toEqual([]);
    c['map'](0, 1);
    c['confirm']();
    expect(results).toEqual([]);
    c['map'](0, 0);
    c['confirm']();
    expect(results).toEqual([[{ name: 'A;B', qty: '2' }]]);
    for (const raw of ['name,qty\nAda,-4', 'name,qty\n,1']) {
      await c['load']([csv(raw)]);
      expect(c['result']().issue).toContain('2');
      c['confirm']();
    }
    expect(results.length).toBe(1);
  });
  it('clears malformed files and ignores stale reads', async () => {
    const c = setup();
    for (const file of [csv('name,qty\nwrong'), csv('name'), { size: 3000000 } as File]) {
      await c['load']([file]);
      expect(c['error']()).toBeTruthy();
      expect(c['sheet']()).toEqual([]);
    }
    const pending = c['load']([csv('name\nOld')]);
    await c['load']([]);
    await pending;
    expect(c['sheet']()).toEqual([]);
    expect(c['loading']()).toBe(false);
  });
});
