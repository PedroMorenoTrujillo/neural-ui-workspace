import { parseNeuDelimitedRows as parse } from './neu-delimited-rows';

describe('delimited files and clipboard', () => {
  it('handles BOM, escaped quotes, CRLF and final empty columns', () => {
    expect(parse('\ufeffa,"b""c",\r\n"1\n2",3,\n', ',', 2, 3)).toEqual([
      ['a', 'b"c', ''],
      ['1\n2', '3', ''],
    ]);
    expect(parse('a\tb\r2\t""', '\t', 2, 2)).toEqual([
      ['a', 'b'],
      ['2', ''],
    ]);
    expect(parse('', ',', 1, 1)).toEqual([]);
  });
  it('refuses truncated, oversized and malformed inputs', () => {
    for (const raw of ['"', '"a"b', 'a,b', 'a\nb']) expect(() => parse(raw, ',', 1, 1)).toThrow();
  });
});
