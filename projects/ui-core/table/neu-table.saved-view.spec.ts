import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  captureNeuTableView,
  NeuTableComponent,
  restoreNeuTableView,
  type NeuTableColumn,
  type NeuTableDataRequest,
  type NeuTableLayoutState,
  type NeuTableQuery,
} from './public_api';

type Field = 'id' | 'name' | 'team';
type Row = { readonly id: number; readonly name: string };

const columns: readonly NeuTableColumn<Row, Field>[] = [
  { id: 'id', field: 'id', header: 'ID' },
  {
    id: 'customer',
    header: 'Customer',
    sort: { field: 'name' },
    filter: { field: 'name', rules: ['contains', 'in'], defaultRule: 'contains' },
  },
  { id: 'team', field: 'team', header: 'Team' },
];
const currentColumns = columns.filter(({ id }) => id !== 'team');
const emptyQuery: NeuTableQuery<Field> = { page: 0, pageSize: 25, search: '', sort: [], filters: null };
const savedLayout: NeuTableLayoutState = {
  order: ['team', 'customer', 'id'],
  hidden: ['team'],
  widths: { team: '160px', customer: '240px' },
  pinnedStart: ['customer'],
  pinnedEnd: ['team', 'customer', 'id'],
};

@Component({
  imports: [NeuTableComponent],
  template: `
    <neu-table
      dataMode="remote"
      [rowKey]="rowKey"
      [columns]="columns"
      [query]="query()"
      [layout]="layout()"
      (dataRequest)="requests.push($event)"
    />
  `,
})
class RemoteSavedViewHost {
  readonly columns = currentColumns;
  readonly query = signal(emptyQuery);
  readonly layout = signal<NeuTableLayoutState>({
    order: [], hidden: [], widths: {}, pinnedStart: [], pinnedEnd: [],
  });
  readonly rowKey = (row: Row) => row.id;
  readonly requests: NeuTableDataRequest<Field>[] = [];
}

describe('NeuTable saved views', () => {
  it('captures detached query and layout values suitable for a JSON record', () => {
    const filterValue = ['Ada', 'Grace'];
    const order = ['customer', 'id'];
    const widths = { customer: '240px' };
    const view = captureNeuTableView(
      { ...emptyQuery, filters: { kind: 'condition', field: 'name', rule: 'in', value: filterValue } },
      { ...savedLayout, order, widths, pinnedEnd: ['id'] },
    );
    filterValue.push('Linus');
    order.reverse();
    widths.customer = '320px';

    const restored = restoreNeuTableView(JSON.parse(JSON.stringify(view)), columns);
    expect(view.version).toBe(1);
    expect(restored).toEqual({ query: view.query, layout: view.layout });
    expect(restored?.query.filters).toMatchObject({ value: ['Ada', 'Grace'] });
    expect(restored?.layout.order).toEqual(['customer', 'id']);
    expect(restored?.layout.widths).toEqual({ customer: '240px' });
  });

  it('drops removed columns, obsolete rules, and groups that became empty', () => {
    const query: NeuTableQuery<Field> = {
      ...emptyQuery,
      sort: [
        { field: 'team', direction: 'asc' },
        { field: 'name', direction: 'desc' },
        { field: 'name', direction: 'asc' },
      ],
      filters: {
        kind: 'group',
        operator: 'and',
        children: [
          { kind: 'condition', field: 'name', rule: 'contains', value: 'Ada' },
          {
            kind: 'group',
            operator: 'or',
            children: [
              { kind: 'condition', field: 'team', rule: 'equals', value: 'Design' },
              { kind: 'condition', field: 'name', rule: 'equals', value: 'Ada' },
            ],
          },
        ],
      },
    };

    const restored = restoreNeuTableView(captureNeuTableView(query, savedLayout), currentColumns);
    expect(restored?.query.sort).toEqual([{ field: 'name', direction: 'desc' }]);
    expect(restored?.query.filters).toEqual({
      kind: 'group',
      operator: 'and',
      children: [{ kind: 'condition', field: 'name', rule: 'contains', value: 'Ada' }],
    });
    expect(restored?.layout).toEqual({
      order: ['customer', 'id'],
      hidden: [],
      widths: { customer: '240px' },
      pinnedStart: ['customer'],
      pinnedEnd: ['id'],
    });
  });

  it('drops each retired capability even when the data field still exists', () => {
    const snapshot = captureNeuTableView<Field>({
      ...emptyQuery,
      sort: [{ field: 'name', direction: 'asc' }, { field: 'team', direction: 'desc' }],
      filters: { kind: 'group', operator: 'and', children: [
        { kind: 'condition', field: 'name', rule: 'contains', value: 'Ada' },
        { kind: 'condition', field: 'team', rule: 'equals', value: 'Design' },
      ] },
    }, savedLayout);
    const restored = restoreNeuTableView(snapshot, [
      { id: 'customer', field: 'name', header: 'Customer', sort: { field: 'name' } },
      { id: 'team', field: 'team', header: 'Team', filter: { field: 'team', rules: ['equals'], defaultRule: 'equals' } },
    ] satisfies readonly NeuTableColumn<Row, Field>[]);
    expect(restored?.query.sort).toEqual([{ field: 'name', direction: 'asc' }]);
    expect(restored?.query.filters).toEqual({ kind: 'group', operator: 'and', children: [
      { kind: 'condition', field: 'team', rule: 'equals', value: 'Design' },
    ] });
  });

  it('uses the current defaults for a new column', () => {
    const added = { id: 'notes', header: 'Notes', width: '12rem' };
    const oldLayout = { ...savedLayout, pinnedEnd: ['id'] };
    const oldView = captureNeuTableView(emptyQuery, oldLayout);
    const restored = restoreNeuTableView(oldView, [...columns, added]);
    expect(restored?.layout).toEqual(oldLayout);
  });

  it('rejects invalid snapshots and unsupported versions', () => {
    const view = captureNeuTableView(emptyQuery, savedLayout);
    for (const invalid of [
      null,
      { ...view, version: 2 },
      { ...view, query: { ...emptyQuery, page: -1 } },
      { ...view, query: { ...emptyQuery, pageSize: 0 } },
      { ...view, query: { ...emptyQuery, search: 2 } },
      { ...view, query: { ...emptyQuery, sort: [{ field: 'name', direction: 'other' }] } },
      { ...view, query: { ...emptyQuery, sort: {} } },
      { ...view, query: { ...emptyQuery, filters: { kind: 'group', operator: 'other' } } },
      {
        ...view,
        query: { ...emptyQuery, filters: { kind: 'condition', field: 'name', rule: 'other' } },
      },
      { ...view, layout: { ...savedLayout, hidden: [3] } },
      { ...view, layout: { ...savedLayout, widths: { customer: 200 } } },
      { ...view, layout: {} },
    ]) {
      expect(restoreNeuTableView(invalid, columns)).toBeNull();
    }
  });

  it('rejects values that would silently change during serialization', () => {
    const cycle: Record<string, unknown> = {};
    cycle['self'] = cycle;
    for (const value of [undefined, Number.NaN, new Date(0), cycle]) {
      const query: NeuTableQuery<Field> = {
        ...emptyQuery,
        filters: { kind: 'condition', field: 'name', rule: 'in', value },
      };
      expect(() => captureNeuTableView(query, savedLayout)).toThrow(TypeError);
      expect(restoreNeuTableView({ version: 1, query, layout: savedLayout }, columns)).toBeNull();
    }
  });

  it('uses the restored query in the next remote request after a column is removed', async () => {
    const fixture = TestBed.createComponent(RemoteSavedViewHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const host = fixture.componentInstance;
    expect(host.requests).toHaveLength(1);

    const previousQuery: NeuTableQuery<Field> = {
      ...emptyQuery,
      search: 'ada',
      sort: [{ field: 'team', direction: 'desc' }],
      filters: { kind: 'condition', field: 'team', rule: 'equals', value: 'Design' },
    };
    const restored = restoreNeuTableView(captureNeuTableView(previousQuery, savedLayout), host.columns)!;
    host.query.set(restored.query);
    host.layout.set(restored.layout);
    await fixture.whenStable();

    expect(host.requests).toHaveLength(2);
    expect(host.requests[1]).toMatchObject({
      reason: 'query',
      query: { search: 'ada', sort: [], filters: null },
    });
    expect(fixture.nativeElement.textContent).toContain('Customer');
    expect(fixture.nativeElement.textContent).not.toContain('Team');
  });
});
