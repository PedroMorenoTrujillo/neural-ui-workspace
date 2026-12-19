import { TestBed } from '@angular/core/testing';
import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
import { NeuFileManagerComponent, type NeuFileRequest } from './neu-file-manager.component';

describe('File manager requests', () => {
  for (const locale of ['es', 'en']) {
    it(`names each file action in ${locale} and hides read-only actions`, () => {
      TestBed.overrideProvider(NEURAL_LOCALE, { useValue: locale });
      const f = TestBed.createComponent(NeuFileManagerComponent);
      const files = ['informe.pdf', 'notas.txt'].map((name, i) => ({
        kind: 'file' as const,
        id: String(i),
        parentId: null,
        name,
      }));
      const actions = locale === 'es' ? ['Renombrar', 'Eliminar'] : ['Rename', 'Remove'];
      const labels = () =>
        Array.from((f.nativeElement as HTMLElement).querySelectorAll('.entry .actions button'), (el) =>
          el.getAttribute('aria-label'),
        );
      f.componentRef.setInput('entries', files);
      f.detectChanges();
      expect(labels()).toEqual(files.flatMap((file) => actions.map((a) => a + ' ' + file.name)));
      f.componentRef.setInput('entries', [{ ...files[0], readonly: true }, files[1]]);
      f.detectChanges();
      expect(labels()).toEqual(actions.map((a) => a + ' notas.txt'));
      f.componentRef.setInput('readonly', true);
      f.detectChanges();
      expect(labels()).toEqual([]);
    });
  }

  it('navigates controlled entries, validates names and waits for the host', () => {
    const f = TestBed.createComponent(NeuFileManagerComponent);
    const folder = { kind: 'folder', id: '1', parentId: null, name: 'Work' } as const;
    const file = { kind: 'file', id: '2', parentId: '1', name: 'A' } as const;
    f.componentRef.setInput('entries', [folder, file]);
    const c = f.componentInstance;
    const requests: NeuFileRequest[] = [];
    c.request.subscribe((r) => requests.push(r));
    f.detectChanges();
    c['open'](folder);
    expect(c.folderId()).toBe('1');
    c['open'](file);
    c['begin']('create');
    for (const name of ['', 'a', '..', 'a/b']) {
      c['name'].set(name);
      c['submit']();
      expect(requests.length).toBe(1);
    }
    c['name'].set('Reports');
    c['submit']();
    expect(requests[1]).toEqual({ kind: 'create', parentId: '1', name: 'Reports' });
    expect(c.entries().length).toBe(2);
    c['begin']('rename', file);
    c['name'].set('B');
    c['submit']();
    c['begin']('remove', file);
    c['submit']();
    c['begin']('upload');
    c['files'].set([new File(['x'], 'x')]);
    c['submit']();
    expect(requests.map((r) => r.kind)).toEqual(['open', 'create', 'rename', 'remove', 'upload']);
    c['begin']('remove', file);
    f.componentRef.setInput('readonly', true);
    c['submit']();
    expect(requests.length).toBe(5);
    f.componentRef.setInput('entries', [{ ...folder, parentId: '1' }]);
    expect(c['trail']()).toEqual([]);
  });
});
