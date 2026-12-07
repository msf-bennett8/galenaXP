import { toCsv, type CsvColumn } from './csv';

interface Row {
  name: string;
  value: string;
}

const cols: CsvColumn<Row>[] = [
  { header: 'Name', accessor: (r) => r.name },
  { header: 'Value', accessor: (r) => r.value },
];

describe('toCsv', () => {
  it('serialises header + rows', () => {
    const csv = toCsv([{ name: 'a', value: '1' }, { name: 'b', value: '2' }], cols);
    expect(csv).toBe('"Name","Value"\r\n"a","1"\r\n"b","2"');
  });

  it('doubles internal quotes per RFC 4180', () => {
    const csv = toCsv([{ name: 'say "hi"', value: 'x' }], cols);
    expect(csv).toContain('"say ""hi"""');
  });

  it('preserves newlines inside a cell', () => {
    const csv = toCsv([{ name: 'line1\nline2', value: 'x' }], cols);
    expect(csv).toContain('"line1\nline2"');
  });

  it('escapes = formula injection', () => {
    const csv = toCsv([{ name: '=cmd|calc', value: 'x' }], cols);
    expect(csv).toContain(`"'=cmd|calc"`);
  });

  it('escapes + formula injection', () => {
    const csv = toCsv([{ name: '+1+2', value: 'x' }], cols);
    expect(csv).toContain(`"'+1+2"`);
  });

  it('escapes - formula injection', () => {
    const csv = toCsv([{ name: '-1-2', value: 'x' }], cols);
    expect(csv).toContain(`"'-1-2"`);
  });

  it('escapes @ formula injection', () => {
    const csv = toCsv([{ name: '@SUM(A1)', value: 'x' }], cols);
    expect(csv).toContain(`"'@SUM(A1)"`);
  });

  it('escapes tab-leading values', () => {
    const csv = toCsv([{ name: '\tmalicious', value: 'x' }], cols);
    expect(csv).toContain('"\'\tmalicious"');
  });

  it('escapes CR-leading values', () => {
    const csv = toCsv([{ name: '\rmalicious', value: 'x' }], cols);
    expect(csv).toContain('"\'\rmalicious"');
  });

  it('handles null and undefined as empty', () => {
    const csv = toCsv([{ name: null as unknown as string, value: undefined as unknown as string }], cols);
    expect(csv).toContain('"",""');
  });

  it('returns only header for empty rows', () => {
    const csv = toCsv([], cols);
    expect(csv).toBe('"Name","Value"');
  });
});
