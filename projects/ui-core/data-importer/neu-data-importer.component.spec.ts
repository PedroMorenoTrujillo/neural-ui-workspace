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
  it('revalidates each correction and clears edits on replacement', async () => {
    const f = TestBed.createComponent(NeuDataImporterComponent);
    f.componentRef.setInput('columns', [{ key: 'name', label: 'Name', required: true }]);
    f.componentRef.setInput('editable', true);
    f.detectChanges();
    const c = f.componentInstance;
    const source = csv('name,qty\n,1\n,2');
    await c['load']([source]);
    expect(c['result']().invalidCell?.row).toBe(1);
    c['correction'].set('Ada');
    c['correct']();
    expect(c['result']().invalidCell?.row).toBe(2);
    c['correction'].set('Bea');
    c['correct']();
    expect(c['result']().issue).toBe('');
    expect(c['result']().rows.map((r) => r['name'])).toEqual(['Ada', 'Bea']);
    await c['load']([source]);
    expect(c['result']().invalidCell?.row).toBe(1);
  });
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
  it('invalidates a previous file and pending reads when a replacement is rejected', async () => {
    const c = setup();
    const results: unknown[] = [];
    c.imported.subscribe((rows) => results.push(rows));
    await c['load']([csv('name,qty\nA,1')]);
    c['reject']('Unsupported format');
    c['confirm']();
    expect(c['files']()).toEqual([]);
    const pending = c['load']([csv('name,qty\nB,2')]);
    c['reject']('Unsupported format');
    await pending;
    c['confirm']();
    expect(c['error']()).toBe('Unsupported format');
    expect(results).toEqual([]);
    await c['load']([csv('name,qty\nC,3')]);
    c['confirm']();
    expect(results).toEqual([[{ name: 'C', qty: '3' }]]);
  });

  it('shows the first invalid row beyond the initial preview', async () => {
    const c = setup();
    await c['load']([csv('name,qty\n' + 'OK,1\n'.repeat(6) + 'Check,0')]);
    expect(c['result']().sample[0].data['name']).toBe('Check');
    expect(c['result']().issue).toContain('8');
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
