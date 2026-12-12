import { parseNeuDelimitedRows } from '@neural-ui/core/internal';
import type {
  NeuTableColumn,
  NeuTableEditCommit,
  NeuTableEditValidation,
  NeuTableEditValueChange,
  NeuTableKey,
  NeuTablePasteResult,
} from '../../public/neu-table.types';
import { readNeuTableEditValue } from './neu-table-editing';

export async function prepareTablePaste<T extends object, K extends NeuTableKey, F extends string>(
  rows: readonly { row: T; key: K }[],
  columns: readonly NeuTableColumn<T, F>[],
  key: K,
  columnId: string,
  text: string,
  validate?: NeuTableEditValidation<T, K, F>,
): Promise<NeuTablePasteResult<T, K, F>> {
  const top = rows.findIndex((row) => row.key === key);
  const left = columns.findIndex((column) => column.id === columnId);
  if (top < 0 || left < 0 || text.length > 1024 * 1024) return { ok: false, reason: 'range' };
  let cells: string[][];
  try {
    cells = parseNeuDelimitedRows(
      text,
      '\t',
      Math.min(1000, rows.length - top),
      columns.length - left,
    );
  } catch (e) {
    return { ok: false, reason: e instanceof RangeError ? 'range' : 'format' };
  }
  if (!cells.length || cells.some((row) => row.length !== cells[0].length))
    return { ok: false, reason: 'format' };
  const commits: NeuTableEditCommit<T, K, F>[] = [];
  for (const [index, values] of cells.entries()) {
    const { row, key } = rows[top + index];
    const changes: NeuTableEditValueChange<F>[] = [];
    for (const [offset, raw] of values.entries()) {
      const col = columns[left + offset];
      if (!col.edit) return { ok: false, reason: 'readonly', key, columnId: col.id };
      const previous = readNeuTableEditValue(row, col);
      let value: unknown;
      try {
        value = col.edit.parsePaste ? col.edit.parsePaste(raw, row) : raw;
      } catch {
        return { ok: false, reason: 'format', key, columnId: col.id };
      }
      if (!Object.is(value, previous))
        changes.push({ columnId: col.id, field: col.edit.field, previous, value });
    }
    if (changes.length) commits.push({ key, row, changes });
  }
  if (validate) {
    for (const commit of commits) {
      try {
        const errors = await validate(commit);
        if (errors.length) return { ok: false, reason: 'validation', key: commit.key, errors };
      } catch {
        return { ok: false, reason: 'validation', key: commit.key };
      }
    }
  }
  return { ok: true, commits };
}
