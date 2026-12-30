// The files of "Export my data" (FR-6.13): a ZIP with, for every table, a CSV file that opens in a
// spreadsheet, and one JSON file with everything.
import { strToU8, zipSync } from 'fflate';
import type { ExportResponse } from '@easyfit/shared';

function cell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(rows: ExportResponse['tables'][string]): string {
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const lines = [columns, ...rows.map((row) => columns.map((column) => row[column]))];
  // The first character tells spreadsheets that names in Urdu are UTF-8.
  return '\uFEFF' + lines.map((line) => line.map(cell).join(',')).join('\r\n');
}

export function exportZip(tables: ExportResponse['tables']): Uint8Array {
  const csv = Object.entries(tables)
    .filter(([, rows]) => rows.length > 0)
    .map(([name, rows]) => [`${name}.csv`, strToU8(toCsv(rows))] as const);
  return zipSync({
    'easyfit.json': strToU8(JSON.stringify(tables, null, 2)),
    ...Object.fromEntries(csv),
  });
}
