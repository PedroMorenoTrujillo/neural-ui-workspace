import { OverlayRef, type FlexibleConnectedPositionStrategy } from '@angular/cdk/overlay';
import { Component, getDebugNode, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { NeuSelectComponent } from '@neural-ui/core/select';
import { By } from '@angular/platform-browser';
import { NeuTableComponent } from './public/neu-table.component-contract';
import {
  NeuTableQueryControlsComponent,
  type TableColumnControls,
  type TableFilterControls,
} from './internal/features/query-controls/neu-table-query-controls.component';
import type {
  NeuTableColumn,
  NeuTableDataMode,
  NeuTableDataRequest,
  NeuTableExpansionOptions,
  NeuTableFilterOptions,
  NeuTableLayoutState,
  NeuTableMetadata,
  NeuTableQuery,
  NeuTableSelection,
  NeuTableSelectionOptions,
} from './public/neu-table.types';

interface Row {
  readonly id: number;
  readonly name: string;
  readonly score: number;
  readonly pinned?: 'start' | 'end';
}

function selectControl(fixture: ComponentFixture<unknown>, label: string): NeuSelectComponent<unknown, unknown> {
  const match = fixture.debugElement.queryAll(By.directive(NeuSelectComponent))
    .find(item => {
      const control = item.componentInstance as NeuSelectComponent<unknown, unknown>;
      return control.label() === label || control.ariaLabel() === label;
    });
  expect(match).toBeDefined();
  return match!.componentInstance;
}
type Field = 'id' | 'name' | 'score';

const rows: readonly Row[] = [
  { id: 99, name: 'Pinned', score: 0, pinned: 'start' },
  { id: 1, name: 'Charlie', score: 30 },
  { id: 2, name: 'Ada', score: 10 },
  { id: 3, name: 'Bravo', score: 20 },
  { id: 4, name: 'Delta', score: 40 },
  { id: 5, name: 'Echo', score: 50 },
];

@Component({
  standalone: true,
  imports: [NeuTableComponent],
  template: `
    <neu-table
      [columnOptions]="{ reorderable: true, resizable: true, hideable: true, pinnable: true }"
      [dataMode]="dataMode()"
      [data]="rows"
      [metadata]="metadata()"
      [columns]="columns"
      [query]="query()"
      [rowKey]="rowKey"
      [rowOptions]="rowOptions"
      [filterOptions]="filterOptions"
      [paginationOptions]="paginationOptions"
      [sortOptions]="sortOptions"
      [selection]="selection()"
      [selectionOptions]="selectionOptions"
      [expansionOptions]="expansionOptions"
      [layout]="layout()"
      (queryChange)="onQuery($event)"
      (selectionChange)="selectionEvents += 1"
      (layoutChange)="layoutEvents += 1"
      (dataRequest)="onRequest($event)"
    />
  `,
})
class QueryUiHostComponent {
  readonly rows = rows;
  readonly dataMode = signal<NeuTableDataMode>('client');
  readonly query = signal<NeuTableQuery<Field>>({
    page: 0,
    pageSize: 2,
    search: '',
    sort: [],
    filters: null,
  });
  readonly selection = signal<NeuTableSelection<number, Field>>({ kind: 'keys', keys: [2, 500] });
  readonly layout = signal<NeuTableLayoutState>({
    order: [],
    hidden: [],
    widths: {},
    pinnedStart: ['name'],
    pinnedEnd: [],
  });
  readonly metadata = signal<NeuTableMetadata>({
    totalItems: 40,
    loading: false,
    error: null,
    queryRevision: 0,
    appliedRequestId: null,
  });
  readonly columns: readonly NeuTableColumn<Row, Field>[] = [
    { id: 'id', header: 'ID', field: 'id', sort: { field: 'id' } },
    {
      id: 'name',
      header: 'Name',
      field: 'name',
      sort: { field: 'name' },
      filter: { field: 'name', rules: ['contains', 'equals'], defaultRule: 'contains' },
    },
    {
      id: 'score',
      header: 'Score',
      field: 'score',
      sort: { field: 'score' },
      filter: { field: 'score', rules: ['equals', 'greaterThan'], defaultRule: 'equals' },
    },
  ];
  readonly filterOptions: NeuTableFilterOptions<Row, Field> = {
    surfaces: ['row', 'menu', 'builder'],
    globalFields: ['name'],
    predicates: {},
    debounceMs: 0,
    commit: 'explicit',
  };
  readonly paginationOptions = {
    enabled: true,
    pageSizeOptions: [2, 4, 10],
    position: 'bottom' as const,
    report: 'range' as const,
    showPageJump: true,
  };
  readonly sortOptions = {
    mode: 'multiple' as const,
    removable: true,
    defaultDirection: 'asc' as const,
    resetPageOnChange: true,
  };
  readonly rowKey = (row: Row) => row.id;
  rowOptions = { reorderable: false, pin: (row: Row) => row.pinned ?? null };
  selectionOptions: NeuTableSelectionOptions<Row> = { mode: 'none' };
  expansionOptions: NeuTableExpansionOptions<Row> = { enabled: false, toggleOnRowClick: false };
  accept = false;
  queryEvents: NeuTableQuery<Field>[] = [];
  requestEvents = 0;
  selectionEvents = 0;
  layoutEvents = 0;

  onQuery(next: NeuTableQuery<Field>): void {
    this.queryEvents.push(next);
    if (this.accept) this.query.set(next);
  }

  onRequest(request: NeuTableDataRequest<Field>): void {
    this.requestEvents += 1;
    this.metadata.update((value) => ({
      ...value,
      queryRevision: request.queryRevision,
      appliedRequestId: request.requestId,
    }));
  }
}

function renderedKeys(native: HTMLElement): string[] {
  return [...native.querySelectorAll<HTMLElement>('tbody tr[data-row-key]')].map(
    (row) => row.dataset['rowKey']!,
  );
}

describe('NeuTable 2 controlled query UI integration', () => {
  it('does not open a dialog or move focus when filter content is missing on attachment', async () => {
    const fixture = TestBed.createComponent(NeuTableQueryControlsComponent);
    const external = document.createElement('button');
    document.body.append(external);
    const action = vi.fn();
    const column: TableColumnControls = {
      id: 'name', name: 'Name', options: {}, filter: true, open: true, filtered: false, action,
    };
    try {
      external.focus();
      fixture.componentRef.setInput('controls', { column });
      fixture.detectChanges();
      await fixture.whenStable();

      expect(document.querySelector('.cdk-overlay-pane')).not.toBeNull();
      expect(document.querySelector('.neu-table2__filter-menu')).toBeNull();
      expect(document.activeElement).toBe(external);
      expect(action).not.toHaveBeenCalled();

      fixture.componentRef.setInput('controls', { column: { ...column, open: false } });
      fixture.detectChanges();
      await fixture.whenStable();
      expect(document.querySelector('.cdk-overlay-pane')).toBeNull();
    } finally {
      external.remove();
    }
  });

  it('applies numeric column menus and keeps their type after zero results', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    const host = fixture.componentInstance;
    host.accept = true;
    host.rowOptions = { reorderable: false, pin: () => null };
    fixture.detectChanges();
    await fixture.whenStable();
    const renderer = fixture.debugElement.query(By.css('neu-table-basic-renderer')).componentInstance as any;
    const apply = async (text: string) => {
      renderer.openFilterMenu(host.columns[2], new MouseEvent('click'));
      renderer.filterDraftRule.set('greaterThan');
      renderer.filterDraftValue.set(text);
      renderer.applyFilterMenu();
      await fixture.whenStable();
    };
    await apply('100');
    expect(renderedKeys(fixture.nativeElement)).toEqual([]);
    expect(host.query().filters).toMatchObject({ value: 100 });
    await apply('35');
    expect(host.query().filters).toMatchObject({ value: 35 });
    expect(renderedKeys(fixture.nativeElement)).toEqual(['4', '5']);
    renderer.filterDraftRule.set('equals');
    renderer.filterDraftValue.set('50');
    renderer.openFilterColumnId.set('score');
    renderer.applyFilterMenu();
    await fixture.whenStable();
    expect(renderedKeys(fixture.nativeElement)).toEqual(['5']);
    expect(renderer.filterValueSample()('missing' as Field)).toBeUndefined();
    expect(renderer.filterValueSample()('name')).toBe('Pinned');
  });
  it('resolves filter samples through column accessors and skips absent source values', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    const host = fixture.componentInstance;
    (host as any).rows = [{ id: 1, name: 'First', score: null }, { id: 2, name: 'Second', score: undefined }, { id: 3, name: 'Third', score: 30 }];
    fixture.detectChanges();
    await fixture.whenStable();
    const renderer = fixture.debugElement.query(By.css('neu-table-basic-renderer')).componentInstance as any;
    expect(renderer.filterValueSample()('score')).toBe(30);
    expect(renderer.filterValueSample()('missing')).toBeUndefined();
  });
  it('applies global search immediately without an extra submit action', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    const host = fixture.componentInstance;
    Object.assign(host.filterOptions, { commit: 'immediate' });
    host.accept = true;
    fixture.detectChanges();
    await fixture.whenStable();
    const native = fixture.nativeElement as HTMLElement;
    const search = native.querySelector<HTMLInputElement>('.neu-table2__search input')!;
    expect(native.querySelector('.neu-table2__search button[type="submit"]')).toBeNull();
    search.value = 'ADA';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    expect(host.query().search).toBe('ADA');
    expect(host.queryEvents).toHaveLength(1);
    expect(native.textContent).not.toContain('Charlie');
    expect(native.querySelector('tbody')?.textContent).toContain('Ada');
    native.querySelector<HTMLButtonElement>('button[aria-label="Clear table search"]')!.click();
    await fixture.whenStable();
    expect(host.query().search).toBe('');
    expect(search.value).toBe('');
    expect(host.queryEvents).toHaveLength(2);
  });

  it('keeps numbered pagination controlled and shows each sort direction', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    const host = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    const native = fixture.nativeElement as HTMLElement;
    const page = native.querySelector<HTMLButtonElement>('button.neu-table2__page-number[aria-label="Page 2"]')!;
    page.click();
    await fixture.whenStable();
    expect(host.queryEvents.at(-1)?.page).toBe(1);
    expect(host.query().page).toBe(0);
    expect(native.querySelector('[aria-current="page"]')?.textContent?.trim()).toBe('1');
    host.accept = true;
    page.click();
    await fixture.whenStable();
    expect(native.querySelector('[aria-current="page"]')?.textContent?.trim()).toBe('2');
    const sort = native.querySelector<HTMLButtonElement>('button[aria-label^="Sort Name"]')!;
    expect(sort.querySelector('svg')?.getAttribute('data-direction')).toBe('none');
    const paths = [
      'M12 19V5m-5 5 5-5 5 5',
      'M12 5v14m-5-5 5 5 5-5',
      'M8 19V5m-4 4 4-4 4 4m4-4v14m-4-4 4 4 4-4',
    ];
    for (const [index, direction] of ['ascending', 'descending', 'none'].entries()) {
      sort.click();
      await fixture.whenStable();
      expect(sort.querySelector('svg')?.getAttribute('data-direction')).toBe(direction);
      expect(sort.querySelectorAll('svg path')).toHaveLength(1);
      expect(sort.querySelector('svg path')?.getAttribute('d')).toBe(paths[index]);
    }
  });
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QueryUiHostComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('formats filter values and guards unsortable or unfiltered columns', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const renderer = fixture.debugElement.query(By.css('neu-table-basic-renderer'))
      .componentInstance as {
      filterValueText(value: unknown): string;
      filterRules(column: NeuTableColumn<Row, Field>): readonly string[];
      appliedFilter(column: NeuTableColumn<Row, Field>): unknown;
      sortPriority(column: NeuTableColumn<Row, Field>): number | null;
      sortActionLabel(column: NeuTableColumn<Row, Field>): string;
      sortColumn(column: NeuTableColumn<Row, Field>, event: MouseEvent): void;
    };
    const plain: NeuTableColumn<Row, Field> = { id: 'plain', header: 'Plain', field: 'name' };
    expect(renderer.filterRules(plain)).toEqual(['equals']);
    expect(renderer.appliedFilter(plain)).toBeNull();
    expect(renderer.sortPriority(plain)).toBeNull();
    expect(renderer.sortActionLabel(plain)).toBe('');
    renderer.sortColumn(plain, new MouseEvent('click'));
    expect(fixture.componentInstance.queryEvents).toEqual([]);

    const values: readonly [unknown, string][] = [
      ['Ada', 'Ada'],
      [4, '4'],
      [4n, '4'],
      [false, 'false'],
      [new Date('2026-01-01T00:00:00Z'), '2026-01-01T00:00:00.000Z'],
      [new Date('invalid'), ''],
      [['Ada', 4, 4n, true, null, {}], 'Ada, 4, 4, true'],
      [null, ''],
      [{ name: 'Ada' }, ''],
    ];
    for (const [value, expected] of values) expect(renderer.filterValueText(value)).toBe(expected);
    expect(renderer.filterRules(fixture.componentInstance.columns[1]!)).toEqual([
      'contains',
      'equals',
    ]);
  });

  it('rejects unsupported row filter rules and applies an explicit valid rule', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    fixture.componentInstance.accept = true;
    fixture.detectChanges();
    await fixture.whenStable();
    const renderer = fixture.debugElement.query(By.css('neu-table-basic-renderer'))
      .componentInstance as {
      filterRule(column: NeuTableColumn<Row, Field>): string;
      filterValue(column: NeuTableColumn<Row, Field>): string;
      queryFilterControls(column: NeuTableColumn<Row, Field>, menu: boolean): TableFilterControls;
      commitRowFilter(column: NeuTableColumn<Row, Field>, event?: Event): void;
      clearFilter(column: NeuTableColumn<Row, Field>): void;
    };
    const column = fixture.componentInstance.columns[1]!;
    const select = document.createElement('select');
    select.innerHTML =
      '<option value="contains">contains</option><option value="equals">equals</option>';
    select.value = 'futureRule';
    renderer.queryFilterControls(column, false).setRule({ currentTarget: select } as unknown as Event);
    expect(renderer.filterRule(column)).toBe('contains');
    select.value = 'equals';
    renderer.queryFilterControls(column, false).setRule({ currentTarget: select } as unknown as Event);
    expect(renderer.filterRule(column)).toBe('equals');
    const input = document.createElement('input');
    input.value = 'Ada';
    renderer.queryFilterControls(column, false).setValue({ currentTarget: input } as unknown as Event);
    expect(renderer.filterValue(column)).toBe('Ada');
    renderer.commitRowFilter(column);
    fixture.detectChanges();
    expect(fixture.componentInstance.query().filters).toEqual({
      kind: 'condition',
      field: 'name',
      rule: 'equals',
      value: 'Ada',
    });
    renderer.clearFilter(column);
    fixture.detectChanges();
    expect(fixture.componentInstance.query().filters).toBeNull();
    renderer.clearFilter({ id: 'plain', header: 'Plain', field: 'name' });
    expect(fixture.componentInstance.query().filters).toBeNull();
  });

  it('commits and clears a row filter through the rendered controls', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    fixture.componentInstance.accept = true;
    fixture.detectChanges();
    await fixture.whenStable();
    const native = fixture.nativeElement as HTMLElement;
    const rule = selectControl(fixture, 'Filter rule for Name');
    rule.value.set('equals');
    fixture.detectChanges();
    const value = native.querySelector<HTMLInputElement>('.neu-table2__row-filter neu-input input')!;
    value.value = 'Ada';
    value.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    (native.querySelector('.neu-table2__row-filter button[neu-button]') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.query().filters).toEqual({
      kind: 'condition',
      field: 'name',
      rule: 'equals',
      value: 'Ada',
    });
    native.querySelector<HTMLButtonElement>('[aria-label="Clear filter for Name"]')!.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.query().filters).toBeNull();
  });

  it('keeps rejected sort applied and accepts one multi-sort proposal without echoes', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const host = fixture.componentInstance;
    const native = fixture.nativeElement as HTMLElement;
    const nameSort = native.querySelector<HTMLButtonElement>('[aria-label^="Sort Name"]')!;
    const before = renderedKeys(native);

    nameSort.click();
    await fixture.whenStable();
    expect(host.queryEvents).toHaveLength(1);
    expect(host.query()).toMatchObject({ sort: [] });
    expect(nameSort.closest('th')?.getAttribute('aria-sort')).toBeNull();
    expect(renderedKeys(native)).toEqual(before);

    host.accept = true;
    nameSort.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
    await fixture.whenStable();
    expect(host.queryEvents).toHaveLength(2);
    expect(host.query().sort).toEqual([{ field: 'name', direction: 'asc' }]);
    expect(nameSort.closest('th')?.getAttribute('aria-sort')).toBe('ascending');
    expect(renderedKeys(native)).toEqual(['99', '2', '3']);
    expect(host.requestEvents).toBe(0);
  });

  it('cycles accepted sort directions and removes a sorted field on the third activation', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    const host = fixture.componentInstance;
    host.accept = true;
    fixture.detectChanges();
    await fixture.whenStable();
    const native = fixture.nativeElement as HTMLElement;
    const sort = native.querySelector<HTMLButtonElement>('th[data-column-id="name"] button')!;

    sort.click();
    await fixture.whenStable();
    expect(host.query().sort).toEqual([{ field: 'name', direction: 'asc' }]);
    expect(sort.closest('th')?.getAttribute('aria-sort')).toBe('ascending');

    sort.click();
    await fixture.whenStable();
    expect(host.query().sort).toEqual([{ field: 'name', direction: 'desc' }]);
    expect(sort.closest('th')?.getAttribute('aria-sort')).toBe('descending');

    sort.click();
    await fixture.whenStable();
    expect(host.query().sort).toEqual([]);
    expect(sort.closest('th')?.getAttribute('aria-sort')).toBeNull();
    expect(host.queryEvents).toHaveLength(3);
  });

  it('uses the rendered descending default and keeps a required sort while reporting page summary', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    const host = fixture.componentInstance;
    host.accept = true;
    Object.assign(host.sortOptions, { defaultDirection: 'desc', removable: false });
    Object.assign(host.paginationOptions, { report: 'summary' });
    fixture.detectChanges();
    await fixture.whenStable();
    const native = fixture.nativeElement as HTMLElement;
    const sort = native.querySelector<HTMLButtonElement>('th[data-column-id="name"] button')!;

    sort.click();
    await fixture.whenStable();
    expect(host.query().sort).toEqual([{ field: 'name', direction: 'desc' }]);
    expect(sort.closest('th')?.getAttribute('aria-sort')).toBe('descending');
    sort.click();
    await fixture.whenStable();
    expect(host.query().sort).toEqual([{ field: 'name', direction: 'asc' }]);
    sort.click();
    await fixture.whenStable();
    expect(host.query().sort).toEqual([{ field: 'name', direction: 'desc' }]);
    expect(host.queryEvents).toHaveLength(3);
    expect(native.textContent).toContain('Page 1 of');
  });

  it('cancels an uncommitted search and clears an applied search through the toolbar', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    const host = fixture.componentInstance;
    host.query.set({ ...host.query(), search: 'Ada' });
    fixture.detectChanges();
    await fixture.whenStable();
    const native = fixture.nativeElement as HTMLElement;
    const search = native.querySelector<HTMLInputElement>('.neu-table2__search input')!;

    search.focus();
    search.value = 'Grace';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();
    expect(search.value).toBe('Ada');
    expect(host.queryEvents).toHaveLength(0);

    host.accept = true;
    native.querySelector<HTMLButtonElement>('button[aria-label="Clear table search"]')!.click();
    await fixture.whenStable();
    expect(host.query().search).toBe('');
    expect(host.queryEvents).toHaveLength(1);
    expect(search.value).toBe('');
  });

  it('clears the visible search after a controlled explicit submission', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    fixture.componentInstance.accept = true;
    fixture.detectChanges();
    await fixture.whenStable();
    const native = fixture.nativeElement as HTMLElement;
    const search = native.querySelector<HTMLInputElement>('.neu-table2__search input')!;
    search.focus();
    search.value = 'Sevilla';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    search.closest('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(fixture.componentInstance.query().search).toBe('Sevilla');
    expect(search.value).toBe('Sevilla');
    native.querySelector<HTMLButtonElement>('button[aria-label="Clear table search"]')!.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.query().search).toBe('');
    expect(search.value).toBe('');
  });

  it('keeps search/menu drafts ephemeral and preserves nested filter branches', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const host = fixture.componentInstance;
    const native = fixture.nativeElement as HTMLElement;
    const search = native.querySelector<HTMLInputElement>('.neu-table2__search input')!;
    search.focus();
    search.value = 'Ada';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    search.closest('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(host.queryEvents.at(-1)?.search).toBe('Ada');
    expect(host.query().search).toBe('');
    expect(search.value).toBe('');

    host.query.set({
      ...host.query(),
      filters: {
        kind: 'group',
        operator: 'or',
        children: [
          { kind: 'condition', field: 'id', rule: 'equals', value: '1' },
          { kind: 'condition', field: 'score', rule: 'greaterThan', value: '15' },
        ],
      },
    });
    await fixture.whenStable();
    host.accept = true;
    native.querySelector<HTMLButtonElement>('button[aria-label="Filter Name"]')!.click();
    await fixture.whenStable();
    const editor = document.querySelector<HTMLElement>('[data-filter-editor="name"]')!;
    const value = editor.querySelector<HTMLInputElement>('input')!;
    value.value = 'a';
    value.dispatchEvent(new Event('input', { bubbles: true }));
    editor.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(JSON.stringify(host.query().filters)).toContain('"operator":"or"');
    expect(JSON.stringify(host.query().filters)).toContain('"field":"id"');
    expect(JSON.stringify(host.query().filters)).toContain('"field":"name"');

    native.querySelector<HTMLButtonElement>('button[aria-label="Filter Name"]')!.click();
    await fixture.whenStable();
    document
      .querySelector<HTMLButtonElement>('[data-filter-editor="name"] button:nth-of-type(2)')!
      .click();
    await fixture.whenStable();
    expect(JSON.stringify(host.query().filters)).not.toContain('"field":"name"');
  });

  it('proposes controlled page and anchor-preserving page size without selection/layout writes', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    const host = fixture.componentInstance;
    host.query.set({ ...host.query(), page: 2, pageSize: 2 });
    fixture.detectChanges();
    await fixture.whenStable();
    const native = fixture.nativeElement as HTMLElement;
    native.querySelector<HTMLButtonElement>('button[aria-label="Previous page"]')!.click();
    await fixture.whenStable();
    expect(host.queryEvents.at(-1)).toMatchObject({ page: 1, pageSize: 2 });
    expect(host.query()).toMatchObject({ page: 2, pageSize: 2 });

    host.accept = true;
    const pageSize = selectControl(fixture, 'Rows per page');
    pageSize.value.set(4);
    await fixture.whenStable();
    expect(host.query()).toMatchObject({ page: 1, pageSize: 4 });
    expect(host.queryEvents).toHaveLength(2);
    expect(host.selection()).toEqual({ kind: 'keys', keys: [2, 500] });
    expect(host.layout().pinnedStart).toEqual(['name']);
    expect(host.selectionEvents).toBe(0);
    expect(host.layoutEvents).toBe(0);
    expect(host.requestEvents).toBe(0);
  });

  it('restores applied filter and page size choices when a control value is cleared', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const pageSize = selectControl(fixture, 'Rows per page');
    pageSize.value.set(null);
    await fixture.whenStable();
    expect(pageSize.value()).toBe(2);
    expect(fixture.componentInstance.queryEvents).toEqual([]);

    fixture.nativeElement.querySelector('.neu-table2__filter-trigger').click();
    fixture.detectChanges();
    await fixture.whenStable();
    const menu = document.querySelector<HTMLElement>('.neu-table2__filter-menu')!;
    const menuRule = getDebugNode(menu.querySelector('neu-select')!)!.componentInstance as NeuSelectComponent<unknown, unknown>;
    menuRule.value.set(null);
    await fixture.whenStable();
    expect(menuRule.value()).toBe('contains');
    expect(fixture.componentInstance.queryEvents).toEqual([]);
    expect(menu.isConnected).toBe(true);
  });

  it('applies a newly chosen rule from the rendered column filter menu', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    const host = fixture.componentInstance;
    host.accept = true;
    fixture.detectChanges();
    await fixture.whenStable();
    const native = fixture.nativeElement as HTMLElement;
    native.querySelector<HTMLButtonElement>('th[data-column-id="score"] .neu-table2__filter-trigger')!.click();
    await fixture.whenStable();
    const form = document.querySelector<HTMLFormElement>('.neu-table2__filter-menu')!;
    const select = getDebugNode(form.querySelector('neu-select')!)!.componentInstance as NeuSelectComponent<unknown, unknown>;
    select.value.set('greaterThan');
    await fixture.whenStable();
    const input = form.querySelector<HTMLInputElement>('neu-input input')!;
    input.value = '35';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(host.queryEvents).toHaveLength(1);
    expect(host.query().filters).toMatchObject({ field: 'score', rule: 'greaterThan', value: 35 });
    expect(renderedKeys(native)).toEqual(['99', '4', '5']);
  });

  it('accepts a page jump while preserving selection and pinned layout', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    const host = fixture.componentInstance;
    host.accept = true;
    fixture.detectChanges();
    await fixture.whenStable();
    const native = fixture.nativeElement as HTMLElement;
    const jump = native.querySelector<HTMLInputElement>('.neu-table2__pagination neu-number-input input')!;

    jump.value = '3';
    jump.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
    expect(host.query()).toMatchObject({ page: 2, pageSize: 2 });
    expect(jump.value).toBe('3');
    expect(host.selection()).toEqual({ kind: 'keys', keys: [2, 500] });
    expect(host.layout().pinnedStart).toEqual(['name']);
    expect(host.selectionEvents).toBe(0);
    expect(host.layoutEvents).toBe(0);
  });

  it.each([
    { start: 2, action: 'First page', expected: 0 },
    { start: 1, action: 'Next page', expected: 2 },
    { start: 0, action: 'Last page', expected: 2 },
  ])(
    'navigates from page $start with the rendered $action action',
    async ({ start, action, expected }) => {
      const fixture = TestBed.createComponent(QueryUiHostComponent);
      const host = fixture.componentInstance;
      host.accept = true;
      host.query.set({ ...host.query(), page: start });
      fixture.detectChanges();
      await fixture.whenStable();
      const native = fixture.nativeElement as HTMLElement;
      const button = native.querySelector<HTMLButtonElement>(`button[aria-label="${action}"]`)!;
      expect(button.disabled).toBe(false);

      button.click();
      await fixture.whenStable();
      expect(host.query().page).toBe(expected);
      expect(host.queryEvents).toHaveLength(1);
      expect(native.querySelector('[aria-current="page"]')?.textContent).toContain(
        String(expected + 1),
      );
      expect(host.selectionEvents).toBe(0);
      expect(host.layoutEvents).toBe(0);
    },
  );

  it('loads the private advanced builder only on demand and proposes one AST snapshot', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const host = fixture.componentInstance;
    const native = fixture.nativeElement as HTMLElement;
    const trigger = [...native.querySelectorAll<HTMLButtonElement>('button')].find((button) =>
      button.textContent?.includes('Advanced filters'),
    )!;
    expect(native.querySelector('neu-table-advanced-filter-builder')).toBeNull();
    trigger.click();
    await fixture.whenStable();
    const builder = native.querySelector<HTMLElement>('neu-table-advanced-filter-builder')!;
    expect(builder).not.toBeNull();
    const value = builder.querySelector<HTMLInputElement>('input')!;
    value.value = 'Ada';
    value.dispatchEvent(new Event('input', { bubbles: true }));
    builder.querySelector<HTMLButtonElement>('button')!.click();
    await fixture.whenStable();
    expect(host.queryEvents).toHaveLength(1);
    expect(host.queryEvents[0]?.filters).toMatchObject({
      kind: 'condition',
      field: 'name',
      rule: 'contains',
      value: 'Ada',
    });
    expect(host.query().filters).toBeNull();
    expect(native.ownerDocument.activeElement).toBe(trigger);
  });

  it('opens and closes the filter menu 100 times without retaining state or emitting proposals', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    const host = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    const native = fixture.nativeElement as HTMLElement;

    for (let index = 0; index < 100; index += 1) {
      native.querySelector<HTMLButtonElement>('[aria-label="Filter Name"]')!.click();
      fixture.detectChanges();
      expect(document.querySelector('[data-filter-editor="name"]')).not.toBeNull();
      document
        .querySelector<HTMLButtonElement>('[data-filter-editor="name"] button:last-of-type')!
        .click();
      fixture.detectChanges();
    }

    expect(document.querySelector('[data-filter-editor="name"]')).toBeNull();
    expect(host.queryEvents).toHaveLength(0);
  });

  it('reflects parent writes for every query slice with zero echo and bypasses remote processing', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    const host = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    host.dataMode.set('remote');
    host.query.set({
      page: 4,
      pageSize: 2,
      search: 'server',
      sort: [{ field: 'score', direction: 'desc' }],
      filters: { kind: 'condition', field: 'name', rule: 'contains', value: 'z' },
    });
    await fixture.whenStable();
    const native = fixture.nativeElement as HTMLElement;
    expect(host.queryEvents).toHaveLength(0);
    expect(host.requestEvents).toBe(1);
    expect(renderedKeys(native)).toEqual(['99', '1', '2', '3', '4', '5']);
    expect(native.querySelector('th[data-column-id="score"]')?.getAttribute('aria-sort')).toBe(
      'descending',
    );
    expect(native.querySelector<HTMLInputElement>('.neu-table2__search input')?.value).toBe(
      'server',
    );

    const pageSize = selectControl(fixture, 'Rows per page');
    pageSize.value.set(4);
    await fixture.whenStable();
    expect(host.queryEvents.at(-1)).toMatchObject({ page: 2, pageSize: 4 });
    expect(host.requestEvents).toBe(1);
  });

  it('uses rendered keyboard, filter and drag controls without mutating applied state', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    const host = fixture.componentInstance;
    host.rowOptions = { reorderable: true, pin: (row: Row) => row.pinned ?? null };
    host.selectionOptions = {
      mode: 'multiple',
      indicator: 'checkbox',
      selectOnRowClick: false,
      modifier: 'toggle',
      range: true,
      toggleAllScope: 'page',
    };
    fixture.detectChanges();
    await fixture.whenStable();
    const native = fixture.nativeElement as HTMLElement;
    const headerSelect = native.querySelector<HTMLInputElement>(
      'thead input[aria-label="Select all rows"]',
    )!;
    headerSelect.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    );
    expect(host.selectionEvents).toBe(1);

    const header = native.querySelector<HTMLElement>('thead th[data-column-id="name"]')!;
    const headerOver = new Event('dragover', { bubbles: true, cancelable: true });
    header.dispatchEvent(headerOver);
    expect(headerOver.defaultPrevented).toBe(true);
    header.dispatchEvent(new Event('dragend', { bubbles: true }));
    header.querySelector<HTMLButtonElement>('[aria-label="Move Name right"]')!.click();
    const resize = header.querySelector<HTMLButtonElement>('.neu-table2__resize-handle')!;
    resize.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }),
    );
    resize.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );
    expect(host.layoutEvents).toBeGreaterThan(0);

    const filterButton = header.querySelector<HTMLButtonElement>(
      'button[aria-label="Filter Name"]',
    )!;
    filterButton.click();
    fixture.detectChanges();
    const filterForm = document.querySelector<HTMLFormElement>('[data-filter-editor="name"]')!;
    filterForm.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(document.querySelector('[data-filter-editor="name"]')).toBeNull();

    const filterInput = native.querySelector<HTMLInputElement>(
      '.neu-table2__row-filter neu-input input',
    )!;
    filterInput.value = 'Ada';
    filterInput.dispatchEvent(new Event('input', { bubbles: true }));
    filterInput.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    );
    expect(host.queryEvents.at(-1)?.filters).toMatchObject({ field: 'name', value: 'Ada' });

    const row = native.querySelector<HTMLElement>('tbody tr[data-row-key]')!;
    const rowOver = new Event('dragover', { bubbles: true, cancelable: true });
    row.dispatchEvent(rowOver);
    expect(rowOver.defaultPrevented).toBe(true);
    row.dispatchEvent(new Event('dragend', { bubbles: true }));
    expect(host.query().filters).toBeNull();
    expect(host.selection()).toEqual({ kind: 'keys', keys: [2, 500] });
  });

  it('restores controlled search text across commit, cancel and clear controls', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    const host = fixture.componentInstance;
    host.query.update((query) => ({ ...query, search: 'applied' }));
    fixture.detectChanges();
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const form = root.querySelector<HTMLFormElement>('form.neu-table2__search')!;
    const input = form.querySelector<HTMLInputElement>('input[type="search"]')!;
    const type = (value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    input.focus();
    type('Ada');
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(input.value).toBe('applied');
    expect(host.queryEvents.at(-1)?.search).toBe('Ada');
    type('temporary');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(input.value).toBe('applied');
    expect(host.queryEvents).toHaveLength(1);
    type('discard');
    form.querySelector<HTMLButtonElement>('button[aria-label="Clear table search"]')!.click();
    expect(input.value).toBe('applied');
    expect(host.queryEvents.map((query) => query.search)).toEqual(['Ada', '']);
  });

  it('refuses invalid filter menu actions and commits a valid row filter', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const renderer = fixture.debugElement.query(By.css('neu-table-basic-renderer'))
      .componentInstance as any;
    const name = fixture.componentInstance.columns[1]!;
    const plain: NeuTableColumn<Row, Field> = { id: 'plain', header: 'Plain', field: 'name' };
    renderer.commitRowFilter(plain);
    renderer.openFilterMenu(plain, new MouseEvent('click'));
    renderer.applyFilterMenu();
    expect(fixture.componentInstance.queryEvents).toHaveLength(0);
    const select = document.createElement('select');
    select.value = 'unsupported';
    renderer.queryFilterControls(name, false).setRule({ currentTarget: select } as unknown as Event);
    expect(renderer.rowFilterDrafts().has(name.id)).toBe(false);
    renderer.filterDraftRule.set('unsupported');
    renderer.openFilterColumnId.set(name.id);
    renderer.applyFilterMenu();
    expect(fixture.componentInstance.queryEvents).toHaveLength(0);
    const input = document.createElement('input');
    input.value = 'Ada';
    renderer.queryFilterControls(name, false).setValue({ currentTarget: input } as unknown as Event);
    renderer.commitRowFilter(name);
    expect(fixture.componentInstance.queryEvents.at(-1)?.filters).toMatchObject({
      field: 'name',
      value: 'Ada',
    });
  });

  it('formats summary pagination and rejects a nonnumeric page jump', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    (fixture.componentInstance.paginationOptions as { report: 'range' | 'summary' }).report =
      'summary';
    fixture.detectChanges();
    await fixture.whenStable();
    const renderer = fixture.debugElement.query(By.css('neu-table-basic-renderer'))
      .componentInstance as any;
    expect(renderer.paginationReport()).toMatch(/^Page 1 of /);
    const input = (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLInputElement>('.neu-table2__pagination neu-number-input input')!;
    input.closest('neu-number-input')!.dispatchEvent(new Event('change', { bubbles: true }));
    expect(fixture.componentInstance.queryEvents).toHaveLength(0);
    input.value = 'unavailable';
    input.dispatchEvent(new Event('change', { bubbles: true }));
    expect(fixture.componentInstance.queryEvents).toHaveLength(0);
    input.value = '2';
    input.dispatchEvent(new Event('change', { bubbles: true }));
    expect(fixture.componentInstance.queryEvents.at(-1)?.page).toBe(1);
  });

  it('labels empty group values and unavailable aggregates without throwing', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const renderer = fixture.debugElement.query(By.css('neu-table-basic-renderer'))
      .componentInstance as any;
    expect(renderer.groupLabel({ value: null })).toBe('Group');
    expect(renderer.groupLabel({ value: 'North' })).toBe('Group North');
    expect(
      renderer.groupAggregateLabel({
        aggregates: [
          { field: 'score', value: null, error: null },
          { field: 'count', value: 3, error: null },
          { field: 'failed', value: null, error: 'missing' },
        ],
      }),
    ).toBe('score: , count: 3, failed: unavailable');
    expect(
      renderer.editorContext(renderer.rows()[0], fixture.componentInstance.columns[0]),
    ).toBeNull();
  });

  it('guards row drops with no active gesture', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const renderer = fixture.debugElement.query(By.css('neu-table-basic-renderer'))
      .componentInstance as any;
    const row = renderer.rows()[0];
    const preventDefault = vi.fn();
    renderer.onRowDrop(row, { preventDefault } as unknown as DragEvent);
    expect(preventDefault).toHaveBeenCalledOnce();
    expect(fixture.componentInstance.selectionEvents).toBe(0);
  });

  it('replaces a pending immediate filter timer before committing the latest draft', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    (fixture.componentInstance.filterOptions as any).commit = 'immediate';
    (fixture.componentInstance.filterOptions as any).debounceMs = 1000;
    fixture.detectChanges();
    await fixture.whenStable();
    const renderer = fixture.debugElement.query(By.css('neu-table-basic-renderer'))
      .componentInstance as any;
    const name = fixture.componentInstance.columns[1]!;
    const input = document.createElement('input');
    input.value = 'Ada';
    renderer.queryFilterControls(name, false).setValue({ currentTarget: input } as unknown as Event);
    const previous = renderer.filterTimers.get(name.id);
    input.value = 'Bravo';
    renderer.queryFilterControls(name, false).setValue({ currentTarget: input } as unknown as Event);
    expect(renderer.filterTimers.get(name.id)).not.toBe(previous);
    renderer.commitRowFilter(name);
    expect(renderer.filterTimers.has(name.id)).toBe(false);
    expect(fixture.componentInstance.queryEvents.at(-1)?.filters).toMatchObject({
      field: 'name',
      value: 'Bravo',
    });
  });

  it('restores a select filter control and uses an explicit preferred rule', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const renderer = fixture.debugElement.query(By.css('neu-table-basic-renderer'))
      .componentInstance as any;
    const column = fixture.componentInstance.columns[1]!;
    const select = document.createElement('select');
    select.add(new Option('Contains', 'contains'));
    renderer.rowFilterControls.set(column.id, select);
    renderer.commitRowFilter(column);
    expect(select.value).toBe(renderer.filterRule(column));
    const preferred: NeuTableColumn<Row, Field> = {
      id: 'preferred',
      header: 'Preferred',
      field: 'name',
      filter: { field: 'name', rules: ['equals'], defaultRule: 'equals' },
    };
    expect(renderer.filterRule(preferred)).toBe('equals');
  });

  it('shows page count without a total and derives layout pin offsets', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    (fixture.componentInstance.paginationOptions as { report: 'range' | 'summary' }).report =
      'summary';
    fixture.componentInstance.dataMode.set('remote');
    fixture.componentInstance.metadata.update((value) => ({ ...value, totalItems: null }));
    fixture.detectChanges();
    await fixture.whenStable();
    const renderer = fixture.debugElement.query(By.css('neu-table-basic-renderer'))
      .componentInstance as any;
    expect(renderer.paginationReport()).toBe('Page 1');
    const name = fixture.componentInstance.columns[1]!;
    expect(renderer.columnPinOffset(name, 'start')).toBe('0px');
    expect(renderer.columnPinOffset(name, 'end')).toBe('0px');
    expect(renderer.selectionIndicator()).toBe('none');
    expect(renderer.editCommitOnBlur()).toBe(false);
    const last = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      'button[aria-label="Last page"]',
    )!;
    last.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(fixture.componentInstance.queryEvents).toHaveLength(0);
  });

  it('cycles a column through start, end and unpinned proposals', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const renderer = fixture.debugElement.query(By.css('neu-table-basic-renderer'))
      .componentInstance as any;
    const name = fixture.componentInstance.columns[1]!;
    renderer.queryColumnControls(name).action('pin', new Event('click'));
    expect(fixture.componentInstance.layoutEvents).toBe(1);
    fixture.componentInstance.layout.update((value) => ({
      ...value,
      pinnedStart: [],
      pinnedEnd: ['name'],
    }));
    fixture.detectChanges();
    renderer.queryColumnControls(name).action('pin', new Event('click'));
    expect(fixture.componentInstance.layoutEvents).toBe(2);
  });

  it('tracks a reorderable row drag and clears it on a same-row drop', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    fixture.componentInstance.rowOptions = {
      reorderable: true,
      pin: (row: Row) => row.pinned ?? null,
    };
    fixture.detectChanges();
    await fixture.whenStable();
    const renderer = fixture.debugElement.query(By.css('neu-table-basic-renderer'))
      .componentInstance as any;
    const row = renderer.rows()[0];
    renderer.onRowDragStart(row);
    expect(renderer.draggedRow()).toBe(row);
    renderer.onRowDrop(row, { preventDefault: vi.fn() } as unknown as DragEvent);
    expect(renderer.draggedRow()).toBeNull();
  });

  it('renders both paginators and preserves an applied page size absent from the choices', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    const host = fixture.componentInstance;
    (host.paginationOptions as { position: 'top' | 'bottom' | 'both' }).position = 'both';
    host.query.update((value) => ({ ...value, pageSize: 7 }));
    fixture.detectChanges();
    await fixture.whenStable();
    const native = fixture.nativeElement as HTMLElement;
    expect(native.querySelectorAll('.neu-table2__pagination')).toHaveLength(2);
    const current = selectControl(fixture, 'Rows per page');
    expect(current.value()).toBe(7);
    expect(current.options()).toContain(7);
    const disabled = current.optionDisabled();
    expect(typeof disabled).toBe('function');
    if (typeof disabled === 'function') expect(disabled(7)).toBe(true);
    expect(native.querySelector('.neu-table2__page-size [role="combobox"]')?.textContent).toContain('7');
  });

  it('omits global search and renders radio selection controls when configured', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    const host = fixture.componentInstance;
    (host.filterOptions as unknown as { globalFields: Field[] }).globalFields = [];
    host.selectionOptions = {
      mode: 'single',
      indicator: 'radio',
      selectOnRowClick: true,
      allowClear: true,
    };
    fixture.detectChanges();
    await fixture.whenStable();
    const native = fixture.nativeElement as HTMLElement;
    expect(native.querySelector('.neu-table2__search')).toBeNull();
    expect(native.querySelector('input[type="radio"]')).not.toBeNull();
    expect(native.querySelector('thead input[type="checkbox"]')).toBeNull();
    native.querySelector<HTMLInputElement>('input[type="radio"]')!.click();
    expect(host.selectionEvents).toBe(1);
  });

  it('uses a configured width preview, pinned offset and first filter rule fallback', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const host = fixture.componentInstance;
    const renderer = fixture.debugElement.query(By.css('neu-table-basic-renderer'))
      .componentInstance as any;
    renderer.resizePreview.set({ columnId: 'name', width: '190px' });
    expect(renderer.columnWidth(host.columns[1])).toBe('190px');
    expect(renderer.columnPinOffset(host.columns[2], 'start')).toContain('190px');
    expect(
      renderer.filterRule({
        id: 'extra',
        header: 'Extra',
        filter: { field: 'name', rules: ['equals'] },
      }),
    ).toBe('equals');
  });

  it('restores a rejected immediate search and preserves the caret on an accepted search', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    const host = fixture.componentInstance;
    Object.assign(host.filterOptions, { commit: 'immediate' });
    host.query.update((value) => ({ ...value, search: 'applied' }));
    fixture.detectChanges();
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const input = root.querySelector<HTMLInputElement>('.neu-table2__search input')!;
    input.focus();
    input.value = 'rejected';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    expect(input.value).toBe('applied');
    expect(host.queryEvents.at(-1)?.search).toBe('rejected');

    host.accept = true;
    input.value = 'accepted';
    input.setSelectionRange(3, 3);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    expect(host.query().search).toBe('accepted');
    expect(input.value).toBe('accepted');
    expect(input.selectionStart).toBe(3);
  });

  it('refits a deferred filter after its measured content grows beyond the initial CDK placement', async () => {
    const observers: { targets: Element[]; callback: () => void; disconnect: ReturnType<typeof vi.fn> }[] = [];
    vi.stubGlobal('ResizeObserver', class {
      readonly targets: Element[] = [];
      readonly disconnect = vi.fn();
      constructor(readonly callback: () => void) { observers.push(this); }
      observe(target: Element) { this.targets.push(target); }
      unobserve() {}
    });
    vi.stubGlobal('visualViewport', { width: 320, height: 420, offsetLeft: 0, offsetTop: 0 });
    const overlays: OverlayRef[] = [];
    const updatePosition = OverlayRef.prototype.updatePosition;
    const updates = vi.spyOn(OverlayRef.prototype, 'updatePosition').mockImplementation(function (this: OverlayRef) {
      overlays.push(this); return updatePosition.call(this);
    });
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    fixture.detectChanges(); await fixture.whenStable();
    const trigger = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.neu-table2__filter-trigger')!;
    trigger.click(); fixture.detectChanges(); await fixture.whenStable();
    const menu = document.querySelector<HTMLElement>('.neu-table2__filter-menu')!;
    const origin = trigger.closest('.neu-table2__column-actions')!;
    const originMeasure = vi.spyOn(origin, 'getBoundingClientRect').mockReturnValue({ left: 248, right: 290, top: 350, bottom: 394, width: 42, height: 44 } as DOMRect);
    const menuMeasure = vi.spyOn(menu, 'getBoundingClientRect').mockReturnValue({ width: 288, height: 182 } as DOMRect);
    const observer = observers.find(candidate => candidate.targets.includes(menu))!;
    expect(observer).toBeDefined();
    observer.callback();
    const overlay = overlays.find(candidate => candidate.overlayElement.contains(menu))!;
    const positions = () => (overlay.getConfig().positionStrategy as FlexibleConnectedPositionStrategy).positions;
    for (const position of positions()) {
      const x = (position.originX === 'end' ? 290 : 248) + position.offsetX!;
      const y = (position.originY === 'bottom' ? 394 : 350) + position.offsetY!;
      expect(x).toBe(24);
      expect(y).toBeGreaterThanOrEqual(8);
      expect(y + 182).toBeLessThanOrEqual(412);
      expect(position.overlayX).toBe('start');
      expect(position.overlayY).toBe('top');
    }
    menuMeasure.mockReturnValue({ width: 304, height: 404 } as DOMRect);
    observer.callback();
    for (const position of positions()) {
      expect((position.originX === 'end' ? 290 : 248) + position.offsetX!).toBe(8);
      expect((position.originY === 'bottom' ? 394 : 350) + position.offsetY!).toBe(8);
    }
    const direction = vi.spyOn(overlay, 'getDirection').mockReturnValue('rtl');
    observer.callback();
    for (const position of positions()) {
      expect(position.overlayX).toBe('end');
      expect((position.originX === 'end' ? 248 : 290) + position.offsetX!).toBe(8);
    }
    overlay.detach(); fixture.detectChanges(); await fixture.whenStable();
    expect(observer.disconnect).toHaveBeenCalled();
    const detachedUpdates = updates.mock.calls.length;
    observer.callback();
    expect(updates).toHaveBeenCalledTimes(detachedUpdates);
    direction.mockRestore();
    originMeasure.mockRestore(); menuMeasure.mockRestore(); updates.mockRestore(); vi.unstubAllGlobals();
  });

  it('captures filter focus once without scrolling, cancels external scroll, and restores its trigger', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const trigger = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.neu-table2__filter-trigger')!;
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    trigger.click();
    fixture.detectChanges();
    await fixture.whenStable();
    const menu = document.querySelector<HTMLElement>('.neu-table2__filter-menu')!;
    expect(menu).not.toBeNull();
    expect(document.activeElement).toBe(menu);
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]]);
    // Both panel scrolling and sibling overlays (a nested Select listbox) stay open.
    menu.dispatchEvent(new Event('scroll'));
    const nested = document.createElement('div');
    nested.className = 'cdk-overlay-pane';
    document.querySelector('.cdk-overlay-container')!.append(nested);
    nested.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(document.querySelector('.neu-table2__filter-menu')).toBe(menu);
    nested.remove();
    const viewport = (fixture.nativeElement as HTMLElement).querySelector('.neu-table2__viewport')!;
    viewport.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.querySelector('.neu-table2__filter-menu')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(focus.mock.calls.at(-1)).toEqual([{ preventScroll: true }]);
    expect(fixture.componentInstance.query().filters).toBeNull();
    focus.mockRestore();
  });

  it('keeps the mobile editor open through keyboard resize and automatic page panning but closes external gestures', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    fixture.detectChanges(); await fixture.whenStable();
    const trigger = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.neu-table2__filter-trigger')!;
    vi.stubGlobal('visualViewport', { width: window.innerWidth, height: window.innerHeight, offsetLeft: 0, offsetTop: 0 });
    trigger.click(); fixture.detectChanges(); await fixture.whenStable();
    const menu = document.querySelector<HTMLElement>('.neu-table2__filter-menu')!;
    const input = menu.querySelector<HTMLInputElement>('input')!;
    input.focus();
    vi.stubGlobal('innerHeight', window.innerHeight - 250);
    vi.stubGlobal('innerWidth', window.innerWidth + 92);
    window.dispatchEvent(new Event('resize'));
    document.dispatchEvent(new Event('scroll'));
    fixture.detectChanges(); await fixture.whenStable();
    expect(document.querySelector('.neu-table2__filter-menu')).toBe(menu);
    expect(document.activeElement).toBe(input);
    input.value = 'typed'; input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges(); await fixture.whenStable();
    expect(input.value).toBe('typed');
    const backdrop = document.querySelector('.cdk-overlay-backdrop')!;
    backdrop.dispatchEvent(new Event('wheel'));
    fixture.detectChanges(); await fixture.whenStable();
    expect(document.querySelector('.neu-table2__filter-menu')).toBeNull();
    trigger.click(); fixture.detectChanges(); await fixture.whenStable();
    document.querySelector<HTMLInputElement>('.neu-table2__filter-menu input')!.focus();
    document.querySelector('.cdk-overlay-backdrop')!.dispatchEvent(new Event('touchmove'));
    fixture.detectChanges(); await fixture.whenStable();
    expect(document.querySelector('.neu-table2__filter-menu')).toBeNull();
    vi.unstubAllGlobals();
  });

  it('dismisses a filter on viewport resize and allows reopening after detachment', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    fixture.detectChanges(); await fixture.whenStable();
    const trigger = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.neu-table2__filter-trigger')!;
    trigger.click(); fixture.detectChanges(); await fixture.whenStable();
    expect(document.querySelector('.neu-table2__filter-menu')).not.toBeNull();
    vi.stubGlobal('innerWidth', window.innerWidth + 20);
    window.dispatchEvent(new Event('resize'));
    fixture.detectChanges(); await fixture.whenStable();
    vi.unstubAllGlobals();
    expect(document.querySelector('.neu-table2__filter-menu')).toBeNull();
    trigger.click(); fixture.detectChanges(); await fixture.whenStable();
    expect(document.querySelector('.neu-table2__filter-menu')).not.toBeNull();
  });

  it('hides value inputs for unary filters and respects a non-expandable row', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    const host = fixture.componentInstance;
    (host.columns[1] as any).filter = {
      field: 'name',
      rules: ['isNull'],
      defaultRule: 'isNull',
    };
    host.expansionOptions = {
      enabled: true,
      toggleOnRowClick: false,
      isExpandable: () => false,
    };
    fixture.detectChanges();
    await fixture.whenStable();
    const native = fixture.nativeElement as HTMLElement;
    expect(
      native.querySelector('.neu-table2__filter-row .neu-table2__expansion-column'),
    ).not.toBeNull();
    expect(native.querySelector('input[aria-label="Filter value for Name"]')).toBeNull();
    expect(native.querySelector('tbody .neu-table2__expansion-column button')).toBeNull();

    const renderer = fixture.debugElement.query(By.css('neu-table-basic-renderer'))
      .componentInstance as any;
    renderer.openFilterMenu(host.columns[1], new MouseEvent('click'));
    fixture.detectChanges();
    await fixture.whenStable();
    const menu = document.querySelector('.neu-table2__filter-menu') as HTMLElement;
    expect(menu).not.toBeNull();
    expect(menu.querySelector('input')).toBeNull();
  });

  it('ignores an unavailable filter menu rule and an unavailable row expansion', async () => {
    const fixture = TestBed.createComponent(QueryUiHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const renderer = fixture.debugElement.query(By.css('neu-table-basic-renderer'))
      .componentInstance as any;
    const rule = renderer.filterDraftRule();
    const select = document.createElement('select');
    select.add(new Option('Equals', 'equals'));
    const change = new Event('change');
    Object.defineProperty(change, 'currentTarget', { value: select });
    renderer.setMenuRule(change);
    expect(renderer.filterDraftRule()).toBe(rule);
    renderer.toggleExpansion(renderer.rows()[0], 'button', new Event('click'));
    expect(fixture.componentInstance.queryEvents).toHaveLength(0);
  });
});
