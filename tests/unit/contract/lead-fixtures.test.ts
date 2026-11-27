/**
 * The lead the e2e, a11y and perf specs register is an answer Go could send (checked strict against the pinned
 * contract), and every spec takes it from the ONE factory (`tests/e2e/helpers/lead-fixtures.ts`): a hand-written
 * lead literal drifted twice (the `source` field the 3a9675ec pin made required), so none is left to drift.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateFixture } from '../../e2e/helpers/contract.ts';
import { crmLead } from '../../e2e/helpers/lead-fixtures.ts';

const ID = '00000000-0000-4000-8000-000000000501';

describe('the lead fixture', () => {
	it.each([
		['GET', '/api/v1/crm/leads', { items: [crmLead({ id: ID })], has_more: false }],
		['GET', `/api/v1/crm/leads/${ID}`, crmLead({ id: ID, stage: 'contacted', city: 'Indore' })]
	] as const)('%s %s is an answer Go could send', (method, path, body) => {
		expect(validateFixture({ method, path, status: 200, body }, { strict: true })).toBeNull();
	});

	it('every spec builds its leads with the factory, never a literal of its own', () => {
		const walk = (dir: string): string[] =>
			readdirSync(dir).flatMap((n) => {
				const p = join(dir, n);
				return statSync(p).isDirectory() ? walk(p) : /\.ts$/.test(p) ? [p] : [];
			});
		const specs = ['tests/e2e', 'tests/a11y', 'tests/visual', 'tests/live'].flatMap(walk);
		// a lead literal: one object with Go's lead fields and its tenant (a request body has no tenant). The overrides
		// passed to a factory (`fakeLead({ ... })`, `crmLead({ ... })`) are not a literal: the factory makes the lead.
		const literals = specs.filter((f) => {
			if (f.replaceAll('\\', '/').endsWith('helpers/lead-fixtures.ts')) return false;
			const src = readFileSync(f, 'utf8');
			// an object literal, one level of nesting allowed (an old lead carried an `address: { ... }`)
			return [...src.matchAll(/\{(?:[^{}]|\{[^{}]*\})*\}/g)].some(
				({ 0: block, index }) =>
					!/\b(fakeLead|crmLead)\(\s*$/.test(src.slice(0, index)) &&
					/\bcontact_name:/.test(block) &&
					/\btenant_id:/.test(block)
			);
		});
		expect(literals).toEqual([]);
	});
});
