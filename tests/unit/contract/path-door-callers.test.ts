/**
 * Review G4 web I-1 (Go BFF_API_CHANGES 4m): Go asks LeadKart staff for `X-Tenant-Scope-Reason` on the
 * `/tenants/{tenantId}/...` "path door" too, not only with `X-Tenant-Id`. The BFF sends the reason only from the
 * signed scope cookie, so a browser call into a company's path routes works only INSIDE that company's scope. The
 * tenant lifecycle writes (suspend, activate) are therefore reached from the scope tree alone: the tenants list
 * enters the company (with its reason) and lands on its settings instead of writing from outside a scope, where
 * Go would answer 400 `tenant_scope_reason_required`.
 *
 * The gateway calls live in the tenants feature; what may USE them is pinned here, and every route that renders
 * them must be under `src/routes/(app)/operator/scope/`.
 */
import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const LIFECYCLE = [
	'suspendTenantMutation',
	'activateTenantMutation',
	'SuspendDialog',
	'TenantActionPanel'
];
const GATEWAY = ['suspendTenant', 'activateTenant'];
const TENANTS = 'src/lib/features/operator/tenants';
const SCOPE_TREE = 'src/routes/(app)/operator/scope/';

/** The feature files that define or carry the lifecycle pieces, each with why it may. */
const CARRIERS: Record<string, string> = {
	[`${TENANTS}/queries.ts`]: 'defines the two lifecycle mutations',
	[`${TENANTS}/index.ts`]: 'the barrel: re-exports the panel and the dialog',
	[`${TENANTS}/components/TenantActionPanel.svelte`]:
		'the lifecycle panel of the scope settings page',
	[`${TENANTS}/components/SuspendDialog.svelte`]: 'the suspend dialog of that page'
};

const sources = globSync('src/**/*.{ts,svelte}', { exclude: ['src/lib/api/generated/**'] }).map(
	(f) => f.split('\\').join('/')
);
const names = (list: string[]) => new RegExp(`\\b(${list.join('|')})\\b`);
/** Files that IMPORT one of `list` (an import statement naming it), never ones that only mention it. */
function importers(list: string[]): string[] {
	const named = names(list);
	return sources.filter((file) =>
		[...readFileSync(file, 'utf8').matchAll(/import\s[^;]*?from\s*['"][^'"]+['"]/gs)].some((m) =>
			named.test(m[0])
		)
	);
}

describe('the path-door writes are made inside a scope only', () => {
	it('scans the sources', () => {
		expect(sources.length).toBeGreaterThan(500);
	});

	it('the lifecycle mutations, panel and dialog are used by their carriers and the scope tree only', () => {
		const outside = importers(LIFECYCLE).filter(
			(file) => !(file in CARRIERS) && !file.startsWith(SCOPE_TREE)
		);
		expect(outside, 'a lifecycle write outside an operator scope gets 400 from Go').toEqual([]);
	});

	it('the scope tree really renders them (the pin is not stale)', () => {
		expect(importers(LIFECYCLE).filter((file) => file.startsWith(SCOPE_TREE))).not.toEqual([]);
		for (const file of Object.keys(CARRIERS)) expect(sources, file).toContain(file);
	});

	it('the gateway calls are made by the tenants queries alone', () => {
		const callers = sources.filter(
			(file) =>
				file !== `${TENANTS}/api.ts` &&
				new RegExp(`\\bapi\\.(${GATEWAY.join('|')})\\(`).test(readFileSync(file, 'utf8'))
		);
		expect(callers).toEqual([`${TENANTS}/queries.ts`]);
	});
});
