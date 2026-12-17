/**
 * CLAUDE.md: "Add a new shared component [to the /styleguide catalogue] in the same change." The shared pieces the
 * page rebuild added (RW1-M9) are drawn there; a source read of the catalogue routes.
 */
import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const catalogue = globSync('src/routes/(dev)/styleguide/**/*.svelte')
	.map((p) => readFileSync(p, 'utf8'))
	.join('\n');

describe('the styleguide draws the shared pieces of the page rebuild', () => {
	it.each([
		'ListPane',
		'HandoverDialog',
		'TransferResult',
		'SettingsFrame',
		'SectionFrame',
		'ChangedElsewhere',
		// a record that settles by event: a dispatch, a goods receipt, a return (X4E §10)
		'SettlingTray',
		// account recovery's review: one request row for every approval kind, one display for a one-time secret
		'StatusListRow',
		'OneTimeSecret',
		// FWR-I4: the one "add a line of the other document"
		'LineAdder',
		// the dock's scroll cue, shared by the section nav and the tab bar (2026-12-04)
		'ScrollCue',
		// the import wizard's in-place cell edit (Plan 2 Task 10)
		'EditableCell',
		// what a record misses and what that blocks (workbook importer Task 14): every record pane with gaps
		'MissingFieldsTray',
		'MissingFieldNote',
		// an app's way into its import page: Team, Stock, Payments, Purchase (Task 18 review I2)
		'ImportAction',
		// a settings list of records switched off, never deleted: the bank accounts and the GST rates (GST review I-2)
		'ActiveListSection',
		// a page fetched as it opens, whose failure offers Try again (final review I-2)
		'LazyPage',
		// the one sort contract of every list (W3 lists plan 2)
		'SortMenu',
		// a list's saved views: presets, the caller's own and the team's (W3 lists plan 2 Task 6)
		'SavedViewsMenu',
		// the register layout of a list (W3 lists plan 2 Task 7)
		'ListRegister'
	])('%s', (name) => {
		expect(catalogue).toMatch(new RegExp(`<${name}\\b`));
	});
});

describe('the styleguide draws the shared variants added since', () => {
	it.each([['ListRow', 'wrap']])('%s %s', (name, variant) => {
		expect(catalogue).toMatch(new RegExp(`<${name}\\b[^>]*\\b${variant}\\b`));
	});
});
