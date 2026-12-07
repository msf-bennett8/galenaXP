/**
 * RFC 4180 compliant CSV serializer with OWASP formula-injection guard.
 *
 * Security:
 * - Cells starting with = + - @ TAB CR are prefixed with a single quote to prevent
 *   Excel/LibreOffice from executing them as formulas (CWE-1236).
 * - All cells are double-quoted; embedded quotes are doubled per RFC 4180.
 * - Newlines within cells are preserved (also quoted).
 *
 * Interop:
 * - Prepends UTF-8 BOM so Excel on Windows opens non-ASCII content correctly.
 * - Uses CRLF line endings per RFC 4180.
 */

const FORMULA_TRIGGERS = /^[=+\-@\t\r]/;

function escapeCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const guarded = FORMULA_TRIGGERS.test(raw) ? `'${raw}` : raw;
  return `"${guarded.replace(/"/g, '""')}"`;
}

export interface CsvColumn<T> {
  header: string;
  accessor: (row: T) => unknown;
}

export function toCsv<T>(rows: T[], columns: CsvColumn<T>[]): string {
  const header = columns.map((c) => escapeCell(c.header)).join(',');
  const body = rows
    .map((row) => columns.map((c) => escapeCell(c.accessor(row))).join(','))
    .join('\r\n');
  return body.length ? `${header}\r\n${body}` : header;
}

export function downloadCsv(filename: string, csv: string): void {
  const bom = '\uFEFF';
  const blob = new Blob([bom + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
