import { TestBed } from '@angular/core/testing';
import { NeuFileManagerComponent, type NeuFileRequest } from './neu-file-manager.component';

describe('File manager requests', () => {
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
