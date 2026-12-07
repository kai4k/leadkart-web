/**
 * THE CSV writer of the web app (a file the page makes for the person to keep: the activation list, the rows an import
 * did not take). RFC 4180: CRLF lines, a field quoted when it holds a quote, comma, CR or LF (quotes doubled). A field
 * that a spreadsheet would read as a formula (`=`, `+`, `-`, `@`, TAB, CR first) gets a leading `'` (OWASP CSV
 * injection). A BOM leads the file so Excel reads it as UTF-8. Pure; no DOM.
 */
const BOM = String.fromCharCode(0xfeff);
const FORMULA_START = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[",\r\n]/;

function cell(value: string): string {
	const safe = FORMULA_START.test(value) ? `'${value}` : value;
	return NEEDS_QUOTES.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function toCsv(header: readonly string[], rows: ReadonlyArray<readonly string[]>): string {
	return BOM + [header, ...rows].map((r) => `${r.map(cell).join(',')}\r\n`).join('');
}
