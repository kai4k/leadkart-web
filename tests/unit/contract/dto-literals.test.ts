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

const ROOTS = ['tests/e2e', 'tests/a11y', 'tests/visual', 'tests/live', 'tests/support'];

const walk = (dir: string): string[] =>
	readdirSync(dir).flatMap((n) => {
		const p = join(dir, n);
		return statSync(p).isDirectory() ? walk(p) : /\.ts$/.test(p) ? [p] : [];
	});

const norm = (p: string) => p.split('\\').join('/');

/**
 * The files that may hold a whole record, each with the reason. The pins are the six deliberately fixed records
 * (the sign-in persona's login, capabilities and company; the Paracip 500 medicine, its batch and its opening
 * stock): specs read them by value. An entry whose file no longer holds one fails the test below, so the list
 * only shrinks.
 */
const ALLOWED: Readonly<Record<string, string>> = {
	'tests/e2e/helpers/fake-jwt.ts': 'the persona pins: login, capabilities, company',
	'tests/support/stock-pins.ts': 'the Paracip 500 pins: medicine, batch, opening stock',
	'tests/support/home-fixtures.ts':
		'the curated role Homes: the visual baselines read these numbers (regenerating them moves the shots)',
	// still being edited by the people-admin and lifecycle waves; each moves onto the factories, then its entry goes
	'tests/e2e/g4e-lifecycle.spec.ts': 'to migrate (lifecycle wave)',
	'tests/e2e/people-admin-fit.spec.ts': 'to migrate (people-admin wave)'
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
});
