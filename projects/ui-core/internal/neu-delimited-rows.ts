/** CSV / spreadsheet clipboard records. Preserve embedded newlines and trailing empty cells. */
export function parseNeuDelimitedRows(
  text: string,
  separator: string,
  maxRows: number,
  maxColumns: number,
): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = '';
  let quoted = false;
  let closed = false;
  const cell = () => {
    if (row.length >= maxColumns) throw new RangeError('columns');
    row.push(value);
    value = '';
    closed = false;
  };
  const end = () => {
    if (rows.length >= maxRows) throw new RangeError('rows');
    cell();
    rows.push(row);
    row = [];
  };
  for (let i = text.startsWith('\ufeff') ? 1 : 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') value += ch;
      else if (text[i + 1] === '"') {
        value += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (ch === separator) cell();
    else if (ch === '\n' || ch === '\r') {
      end();
      if (ch === '\r' && text[i + 1] === '\n') i++;
    } else if (closed) throw new SyntaxError('unexpected text after quote');
    else if (ch === '"' && !value) quoted = true;
    else value += ch;
  }
  if (quoted) throw new SyntaxError('unterminated quote');
  if (value || row.length || closed) end();
  return rows;
}
