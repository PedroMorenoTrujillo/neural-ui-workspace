import { prepareTablePaste } from './internal/editing/neu-table-paste';
import type { NeuTableColumn } from './public/neu-table.types';

const rows = [
  { key: 5, row: { name: 'Alice', qty: 1 } },
  { key: 1, row: { name: 'Bo', qty: 2 } },
];
const columns: NeuTableColumn<{ name: string; qty: number }, 'name' | 'qty'>[] = [
  { id: 'name', header: 'Name', field: 'name', edit: { field: 'name' } },
  {
    id: 'qty',
    header: 'Units',
    field: 'qty',
    edit: {
      field: 'qty',
      parsePaste: (raw) => {
        if (!Number.isInteger(Number(raw))) throw new Error();
        return Number(raw);
      },
    },
  },
  { id: 'lock', header: 'Locked' },
];
describe('Table clipboard batches', () => {
  it('uses the displayed order and typed edits and leaves source rows intact', async () => {
    const result = await prepareTablePaste(
      rows,
      columns,
      5,
      'name',
      'Amy\t4\r\nBo\t5\r\n',
      async () => [],
    );
    expect(result).toMatchObject({
      ok: true,
      commits: [
        {
          key: 5,
          changes: [
            { previous: 'Alice', value: 'Amy' },
            { previous: 1, value: 4 },
          ],
        },
        { key: 1, changes: [{ previous: 2, value: 5 }] },
      ],
    });
    expect(rows[0].row.qty).toBe(1);
    expect(await prepareTablePaste(rows, columns, 1, 'qty', '2')).toEqual({
      ok: true,
      commits: [],
    });
  });
  it('rejects the entire paste on any invalid cell', async () => {
    for (const [raw, reason] of [
      ['a\t3\tx', 'readonly'],
      ['x\ty', 'format'],
      ['a\nb\nc', 'range'],
      ['a\tb\nc', 'format'],
      ['"', 'format'],
    ]) {
      expect(await prepareTablePaste(rows, columns, 5, 'name', raw)).toMatchObject({
        ok: false,
        reason,
      });
    }
    for (const validate of [
      () => [{ code: 'stock', message: 'low' }],
      async () => {
        throw new Error();
      },
    ]) {
      expect(await prepareTablePaste(rows, columns, 5, 'qty', '4', validate)).toMatchObject({
        ok: false,
        key: 5,
        reason: 'validation',
      });
    }
    expect(await prepareTablePaste(rows, columns, 5, 'missing', '4')).toEqual({
      ok: false,
      reason: 'range',
    });
  });
});
