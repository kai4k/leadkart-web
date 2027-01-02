/**
 * No spec writes a whole DTO by hand. A record Go answers is generated from the generated contract
 * (`tests/support/fake`) and a test overrides only what it asserts: a hand-written record drifted from Go's twice
 * (the `source` field the 3a9675ec pin made required), and its every field is a value no test asked for.
 *
 * What counts: an object literal, in the browser suites or their shared support, that names four or more of the
 * keys Go requires of one generated `*Dto` / `*Response` / `*Summary` (`tests/support/dto-literals.ts`). The
 * overrides a factory call takes, and what a test EXPECTS (`toMatchObject({ ... })`), are not records.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { findDtoLiterals } from '../../support/dto-literals.ts';

const ROOTS = [
	'tests/e2e',
	'tests/a11y',
	'tests/visual',
	'tests/live',
	'tests/support',
	'tests/unit'
];

const walk = (dir: string): string[] =>
	readdirSync(dir).flatMap((n) => {
		const p = join(dir, n);
		return statSync(p).isDirectory() ? walk(p) : /\.ts$/.test(p) ? [p] : [];
	});

const norm = (p: string) => p.split('\\').join('/');

/**
 * The files that may hold a whole record, each with the reason. The pins are the five deliberately fixed records
 * (the sign-in persona's login and capabilities; the Paracip 500 medicine, its batch and its opening
 * stock): specs read them by value. An entry whose file no longer holds one fails the test below, so the list
 * only shrinks.
 */
const ALLOWED: Readonly<Record<string, string>> = {
	'tests/live/lead-list-filters.live.spec.ts':
		'the create requests and workbook rows under test: each field is what a filter reads',
	'tests/e2e/helpers/fake-jwt.ts': 'the persona pins: login, capabilities',
	'tests/support/stock-pins.ts': 'the Paracip 500 pins: medicine, batch, opening stock',
	'tests/support/home-fixtures.ts':
		'the curated role Homes: the visual baselines read these numbers (regenerating them moves the shots)',
	// unit tests whose literal IS the input under test: an invalid or partial body, a table of pins, form values
	'tests/unit/api/schema-messages-sweep.test.ts': 'deliberately invalid form values, one per rule',
	'tests/unit/api/bulk-transfer.test.ts':
		'the generic transfer result of the shared bulk loop, not a DTO',
	'tests/unit/components/create-user-sheet.test.ts':
		'the password rules the sheet prints (every field is read) and a roster row',
	'tests/unit/components/identity-truth.test.ts':
		'session rows with null dates: the screen must survive them',
	'tests/unit/components/lead-activity.test.ts': 'a partial task row in a hoisted query mock',
	'tests/unit/components/person-detail.test.ts':
		'row data inside a hoisted vi.mock factory (no imports yet)',
	'tests/unit/components/user-started-navigation.test.ts':
		'search hits inside a hoisted vi.mock factory',
	'tests/unit/contract/fixture-contract.test.ts':
		'checks the persona pins and the compat builders against the contract',
	'tests/unit/contract/stock-fixtures.test.ts': 'a table of wire bodies fed to validateFixture',
	'tests/unit/features/company-settings/company-settings-fixtures.ts':
		'the curated company-settings policy the settings screens read',
	'tests/unit/features/inventory/view-models.test.ts': 'the product form values under test',
	'tests/unit/utils/password-policy.test.ts': 'password rules whose every field the sentence reads'
};

const files = ROOTS.flatMap(walk)
	.map(norm)
	.filter((f) => !f.startsWith('tests/support/fake/') && f !== 'tests/support/dto-literals.ts');

const literalsOf = (f: string) => findDtoLiterals(f, readFileSync(f, 'utf8'));

describe('hand-written DTO literals in the browser suites', () => {
	it('none outside the pinned files: build the record with the generator and override what the test asserts', () => {
		const found = files
			.filter((f) => !(f in ALLOWED))
			.flatMap((f) => literalsOf(f).map((l) => `${f}:${l.line} (${l.dto})`));
		expect(found).toEqual([]);
	});

	// The list only shrinks (as the arch allow-lists do). The number is pinned, not a ceiling: the commit that drops an
	// entry lowers it, so the list cannot shrink and then grow back to it unseen. 15 after the 2026-12-18 contract re-pin (the address literal no longer matches a DTO); 16 with the lead filter spec.
	it('the allow-list is exactly the pinned size', () => {
		expect(Object.keys(ALLOWED)).toHaveLength(16);
	});

	// `lenient` hands a body the schema would refuse to the app: right for a unit test about what the web does with it.
	// A browser suite serves bodies to the whole app, so there the body must be one Go could send.
	it('no browser suite or shared support file passes lenient', () => {
		const offenders = ROOTS.filter((r) => r !== 'tests/unit')
			.flatMap(walk)
			.map(norm)
			.filter((f) => !f.startsWith('tests/support/fake/') && f !== 'tests/support/dto-literals.ts')
			.filter((f) => /\blenient\s*:/.test(readFileSync(f, 'utf8')));
		expect(offenders).toEqual([]);
	});

	it.each(Object.entries(ALLOWED))('%s still needs its entry (%s)', (f) => {
		expect(literalsOf(f).length).toBeGreaterThan(0);
	});

	it('finds a whole lead, order and role written by hand, and lets a factory take its overrides', () => {
		const lead = `const a = { id: 'x', tenant_id: 't', contact_name: 'n', stage: 'new', source: 'manual', temperature: 'warm' };`;
		const role = `const r = { id: 'x', tenant_id: 't', name: 'n', is_active: true, hierarchy_level: 1, permissions: [] };`;
		const viaFactory = `const b = fakeLead({ id: 'x', tenant_id: 't', contact_name: 'n', stage: 'new', source: 'manual' });`;
		const expected = `expect(sent).toMatchObject({ id: 'x', tenant_id: 't', contact_name: 'n', stage: 'new' });`;
		expect(findDtoLiterals('a.ts', lead).map((l) => l.dto)).toEqual(['CrmLeadDto']);
		expect(findDtoLiterals('b.ts', role).map((l) => l.dto)).toEqual(['RoleDto']);
		expect(findDtoLiterals('c.ts', viaFactory)).toEqual([]);
		expect(findDtoLiterals('d.ts', expected)).toEqual([]);
	});

	it('leaves a field the contract declares inline to that field, not to a DTO of the same shape', () => {
		const wait = `{ requested_at: '2026-12-01T10:00:00Z', stalled: false }`;
		const inline = `const a = { stock_release: ${wait} };`;
		const named = `const b = { restock: ${wait} };`;
		expect(findDtoLiterals('a.ts', inline)).toEqual([]);
		expect(findDtoLiterals('b.ts', named).map((l) => l.dto)).toEqual(['CreditNoteRestockDto']);
	});
});
