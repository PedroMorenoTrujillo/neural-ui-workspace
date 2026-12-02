import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { DeferBlockBehavior, DeferBlockState, TestBed } from '@angular/core/testing';
import { NeuTreeTableComponent } from './public/neu-tree-table.component-contract';
import { NeuTreeTableCellDirective } from './public/neu-tree-table-template-contracts';
import type {
  NeuTreeTableEditCancel,
  NeuTreeTableEditChange,
  NeuTreeTableEditCommit,
  NeuTreeTableEditState,
  NeuTreeTableEditingOptions,
  NeuTreeTableExpandedKeysChange,
  NeuTreeTableHierarchy,
  NeuTreeTableRowAction,
} from './public/neu-tree-table.types';

interface Row {
  readonly id: number;
  readonly name: string;
}

@Component({
  standalone: true,
  imports: [NeuTreeTableComponent, NeuTreeTableCellDirective],
  template: `
    <neu-tree-table
      [data]="rows()"
      [hierarchy]="hierarchy"
      [columns]="columns"
      [rowKey]="rowKey"
      [hierarchyOptions]="{ treeColumnId: 'name', indentSize: 16 }"
      [expandedKeys]="expandedKeys()"
      [editState]="editState()"
      [editingOptions]="editingOptions()"
      [interactionOptions]="{
        navigation: 'row',
        wrapFocus: false,
        announceChanges: false,
        contextMenuAction: true
      }"
      (expandedKeysChange)="acceptExpansion($event)"
      (editStateChange)="acceptEdit($event)"
      (editCommit)="commits.update((values) => [...values, $event])"
      (editCancel)="cancels.update((values) => [...values, $event])"
      (rowAction)="actions.update((values) => [...values, $event])"
    >
      @if (showCellEditButton()) {
        <ng-template neuTreeTableCell="name" let-row>
          <button type="button" class="open-cell-editor" (click)="openCellEdit(row, $event)">
            {{ row.name }}
          </button>
        </ng-template>
      }
    </neu-tree-table>
  `,
})
class FinalFeaturesHostComponent {
  readonly rows = signal<readonly Row[]>([
    { id: 1, name: 'Root' },
    { id: 2, name: 'Child' },
  ]);
  readonly hierarchy: NeuTreeTableHierarchy<number> = {
    hierarchyRevision: 1,
    queryRevision: 1,
    roots: {
      status: 'loaded',
      keys: [1],
      relationRevision: 1,
      appliedRequestId: null,
      total: 1,
      completeness: 'complete',
    },
    children: [
      {
        parentKey: 1,
        relation: {
          status: 'loaded',
          keys: [2],
          relationRevision: 1,
          appliedRequestId: null,
          total: 1,
          completeness: 'complete',
        },
      },
    ],
  };
  readonly columns = [
    {
      id: 'name',
      header: 'Name',
      field: 'name' as const,
      value: (row: Row) => row.name,
      edit: {
        field: 'name' as const,
        read: (row: Row) => row.name,
        write: (row: Row, value: unknown): Row => ({ ...row, name: String(value) }),
      },
    },
  ] as const;
  readonly expandedKeys = signal<readonly number[]>([1]);
  readonly showCellEditButton = signal(false);
  readonly acceptEditState = signal(true);
  readonly validate = ({ draft }: { readonly draft: Readonly<Partial<Row>> }) =>
    draft.name === '' ? 'Name is required' : true;
  readonly editState = signal<NeuTreeTableEditState<number>>({ kind: 'none' });
  readonly editingOptions = signal<NeuTreeTableEditingOptions<Row, number, 'name'>>({
    mode: 'cell', validate: this.validate,
  });
  readonly changes = signal<readonly NeuTreeTableEditChange<number>[]>([]);
  readonly commits = signal<readonly NeuTreeTableEditCommit<Row, number, 'name'>[]>([]);
  readonly cancels = signal<readonly NeuTreeTableEditCancel<Row, number>[]>([]);
  readonly actions = signal<readonly NeuTreeTableRowAction<Row, number>[]>([]);
  readonly rowKey = (row: Row) => row.id;
  openCellEdit(row: Row, event: Event): void {
    event.stopPropagation();
    this.editState.set({ kind: 'cell', key: row.id, columnId: 'name' });
  }
  acceptExpansion(change: NeuTreeTableExpandedKeysChange<number>): void {
    this.expandedKeys.set(change.next);
  }

  acceptEdit(change: NeuTreeTableEditChange<number>): void {
    this.changes.update((values) => [...values, change]);
    if (this.acceptEditState()) this.editState.set(change.next);
  }
}

describe('NeuTreeTable 2 final feature integration', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  it('routes row actions without DOM events or selection side effects', async () => {
    const fixture = TestBed.createComponent(FinalFeaturesHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const row = fixture.nativeElement.querySelector('tr[data-node-key]') as HTMLTableRowElement;
    const cell = row.querySelector('td') as HTMLTableCellElement;
    cell.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 220));
    cell.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    cell.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await fixture.whenStable();
    expect(fixture.componentInstance.actions().map((action) => action.source)).toEqual([
      'click',
      'double-click',
      'context-menu',
      'keyboard',
    ]);
    expect(fixture.componentInstance.actions().every((action) => !('event' in action))).toBe(true);
  });

  it('edits through the private deferred Signal Forms editor and commits exactly once', async () => {
    const fixture = TestBed.createComponent(FinalFeaturesHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const cell = fixture.nativeElement.querySelector('tr[data-node-key] td') as HTMLTableCellElement;
    cell.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const editor = fixture.nativeElement.querySelector('[data-tree-editor]') as HTMLInputElement;
    expect(editor).toBeTruthy();
    editor.value = 'Renamed';
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    const save = fixture.nativeElement.querySelector('.neu-tree-table2__editor-actions button') as HTMLButtonElement;
    save.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.commits()).toHaveLength(1);
    expect(fixture.componentInstance.commits()[0]?.value).toEqual({ id: 1, name: 'Renamed' });
    expect(fixture.componentInstance.rows()[0]?.name).toBe('Root');
    expect(fixture.componentInstance.editState()).toEqual({ kind: 'none' });
  });

  it('cancels a filtered/collapsed hidden edit exactly once', async () => {
    const fixture = TestBed.createComponent(FinalFeaturesHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.editState.set({ kind: 'cell', key: 2, columnId: 'name' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.expandedKeys.set([]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.componentInstance.cancels()).toHaveLength(1);
    expect(fixture.componentInstance.cancels()[0]?.reason).toBe('hidden');
    expect(fixture.componentInstance.changes().filter((change) => change.source === 'hidden')).toHaveLength(1);
  });

  it('commits with Enter and cancels with Escape without sending either key to the row', async () => {
    const fixture = TestBed.createComponent(FinalFeaturesHostComponent);
    const host = fixture.componentInstance;
    host.editingOptions.set({ mode: 'row', validate: host.validate });
    const edit = async (): Promise<HTMLInputElement> => {
      fixture.detectChanges();
      await fixture.whenStable();
      const row = fixture.nativeElement.querySelector('tr[data-node-key]') as HTMLTableRowElement;
      row.focus();
      row.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', bubbles: true, cancelable: true }));
      fixture.detectChanges();
      await fixture.whenStable();
      return fixture.nativeElement.querySelector('[data-tree-editor]') as HTMLInputElement;
    };

    let editor = await edit();
    expect(document.activeElement).toBe(editor);
    const rowKeydown = vi.fn();
    fixture.nativeElement.addEventListener('keydown', rowKeydown);
    editor.value = 'Renamed using Enter';
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    expect(editor.dispatchEvent(enter)).toBe(false);
    await fixture.whenStable();
    expect(host.commits().map(({ value }) => value.name)).toEqual(['Renamed using Enter']);

    fixture.nativeElement.removeEventListener('keydown', rowKeydown);
    editor = await edit();
    fixture.nativeElement.addEventListener('keydown', rowKeydown);
    editor.value = 'Discarded draft';
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    expect(editor.dispatchEvent(escape)).toBe(false);
    await fixture.whenStable();
    expect(host.cancels()).toHaveLength(1);
    expect(host.editState()).toEqual({ kind: 'none' });
    expect(host.commits()).toHaveLength(1);
    expect(host.actions()).toEqual([]);
    expect(rowKeydown).not.toHaveBeenCalled();
  });

  it.each([
    { leaves: false, outcome: 'focuses the editor when the user stays in the row' },
    { leaves: true, outcome: 'preserves external focus after the user leaves' },
  ])('$outcome while the TreeTable editor chunk is pending', async ({ leaves }) => {
    TestBed.configureTestingModule({ deferBlockBehavior: DeferBlockBehavior.Manual });
    const fixture = TestBed.createComponent(FinalFeaturesHostComponent);
    const host = fixture.componentInstance;
    host.editingOptions.set({ mode: 'row', validate: host.validate });
    fixture.detectChanges();
    await fixture.whenStable();
    const row = fixture.nativeElement.querySelector('tr[data-node-key]') as HTMLTableRowElement;
    const external = document.createElement('button');
    document.body.append(external);
    try {
      row.focus();
      row.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', bubbles: true, cancelable: true }));
      fixture.detectChanges();
      await fixture.whenStable();
      expect(host.editState()).toEqual({ kind: 'row', key: 1 });
      expect(fixture.nativeElement.querySelector('[data-tree-editor]')).toBeNull();
      const [editorBlock] = await fixture.getDeferBlocks();

      if (leaves) external.focus();
      await editorBlock.render(DeferBlockState.Complete);
      await fixture.whenStable();
      const editor = fixture.nativeElement.querySelector('[data-tree-editor]') as HTMLInputElement;
      expect(editor).not.toBeNull();
      expect(document.activeElement).toBe(leaves ? external : editor);
    } finally {
      external.remove();
    }
  });

  it('moves focus into the deferred editor when its opening control was replaced', async () => {
    TestBed.configureTestingModule({ deferBlockBehavior: DeferBlockBehavior.Manual });
    const fixture = TestBed.createComponent(FinalFeaturesHostComponent);
    fixture.componentInstance.showCellEditButton.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const native = fixture.nativeElement as HTMLElement;
    const trigger = native.querySelector<HTMLButtonElement>('.open-cell-editor')!;

    trigger.focus();
    expect(document.activeElement).toBe(trigger);
    trigger.click();
    await fixture.whenStable();
    expect(trigger.isConnected).toBe(false);
    expect(document.activeElement).toBe(document.body);

    const [editorBlock] = await fixture.getDeferBlocks();
    await editorBlock.render(DeferBlockState.Complete);
    await fixture.whenStable();
    const editor = native.querySelector<HTMLInputElement>('[data-tree-editor]')!;
    expect(editor.value).toBe('Root');
    expect(document.activeElement).toBe(editor);
  });

  it('does not re-open the same cancelled edit while the parent still applies the previous state', async () => {
    const fixture = TestBed.createComponent(FinalFeaturesHostComponent);
    const host = fixture.componentInstance;
    host.acceptEditState.set(false);
    host.editState.set({ kind: 'cell', key: 1, columnId: 'name' });
    fixture.detectChanges();
    await fixture.whenStable();
    const cancel = fixture.nativeElement.querySelector('.neu-tree-table2__editor-actions button:last-child') as HTMLButtonElement;
    cancel.click();
    await fixture.whenStable();
    host.rows.set([{ id: 1, name: 'External update' }, { id: 2, name: 'Child' }]);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(host.editState()).toEqual({ kind: 'cell', key: 1, columnId: 'name' });
    expect(fixture.nativeElement.querySelector('[data-tree-editor]')).toBeNull();
    expect(host.cancels()).toHaveLength(1);
    expect(host.commits()).toEqual([]);
  });

  it('keeps an invalid edit open until the user cancels it', async () => {
    const fixture = TestBed.createComponent(FinalFeaturesHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const cell = fixture.nativeElement.querySelector('tr[data-node-key] td') as HTMLTableCellElement;
    cell.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const editor = fixture.nativeElement.querySelector('[data-tree-editor]') as HTMLInputElement;
    editor.value = '';
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    const actions = fixture.nativeElement.querySelectorAll('.neu-tree-table2__editor-actions button') as NodeListOf<HTMLButtonElement>;
    actions[0]!.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.commits()).toHaveLength(0);
    expect(fixture.componentInstance.editState()).toMatchObject({ kind: 'cell', key: 1 });
    actions[1]!.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.cancels()).toHaveLength(1);
    expect(fixture.componentInstance.editState()).toEqual({ kind: 'none' });
  });

  it('rejects a stale edit key without fabricating an edited row', async () => {
    const fixture = TestBed.createComponent(FinalFeaturesHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.editState.set({ kind: 'cell', key: 999, columnId: 'name' });
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.editState()).toEqual({ kind: 'none' });
    expect(fixture.componentInstance.changes().filter((change) => change.source === 'hidden')).toHaveLength(1);
    expect(fixture.componentInstance.cancels()).toHaveLength(0);
  });

  it('reconciles a pristine editor with a parent row replacement', async () => {
    const fixture = TestBed.createComponent(FinalFeaturesHostComponent);
    fixture.componentInstance.editState.set({ kind: 'cell', key: 1, columnId: 'name' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const editor = fixture.nativeElement.querySelector('[data-tree-editor]') as HTMLInputElement;
    expect(editor.value).toBe('Root');
    fixture.componentInstance.rows.set([{ id: 1, name: 'Server update' }, { id: 2, name: 'Child' }]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect((fixture.nativeElement.querySelector('[data-tree-editor]') as HTMLInputElement).value)
      .toBe('Server update');
    expect(fixture.componentInstance.commits()).toHaveLength(0);
  });

  it('retains a typed draft when applied expansion changes without replacing its source row', async () => {
    const fixture = TestBed.createComponent(FinalFeaturesHostComponent);
    const host = fixture.componentInstance;
    host.editState.set({ kind: 'cell', key: 1, columnId: 'name' });
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.nativeElement.querySelector('[data-tree-editor]') as HTMLInputElement;
    editor.value = 'Draft';
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    host.expandedKeys.set([]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[data-tree-editor]')).toBe(editor);
    expect(editor.value).toBe('Draft');
    expect(host.commits()).toEqual([]);
    expect(host.cancels()).toEqual([]);
  });

  it('does not open an editor when applied state points to a missing column', async () => {
    const fixture = TestBed.createComponent(FinalFeaturesHostComponent);
    const host = fixture.componentInstance;
    host.editState.set({ kind: 'cell', key: 1, columnId: 'unavailable' });
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[data-tree-editor]')).toBeNull();
    expect(host.commits()).toEqual([]);
    expect(host.cancels()).toEqual([]);
    expect(host.rows()[0]?.name).toBe('Root');
  });

  it('opens a row editor only when an editable column is present', async () => {
    const fixture = TestBed.createComponent(FinalFeaturesHostComponent);
    fixture.componentInstance.editingOptions.set({ mode: 'row', validate: fixture.componentInstance.validate });
    fixture.componentInstance.editState.set({ kind: 'row', key: 1 });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-tree-editor]')).not.toBeNull();
    expect(fixture.componentInstance.editState()).toEqual({ kind: 'row', key: 1 });
  });

  it('releases 100 editing/action instances without late outputs', async () => {
    for (let index = 0; index < 100; index += 1) {
      const fixture = TestBed.createComponent(FinalFeaturesHostComponent);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.destroy();
      expect(fixture.componentInstance.commits()).toHaveLength(0);
      expect(fixture.componentInstance.cancels()).toHaveLength(0);
    }
  }, 15_000);
});
