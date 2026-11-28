/**
 * Where a Home row leads: an app's entry for an app the caller may open, and the approver's queue (the request itself
 * under it) for an approval, a request line of Today and the approvals card's "Review" (final review FA-I5).
 */
import { describe, expect, it, vi } from 'vitest';

// the real `resolve` fills the route's parameters; the shared stub returns the template
vi.mock('$app/paths', () => ({
	resolve: (template: string, params: Record<string, string> = {}) =>
		template
			.replace('/(app)', '')
			.replace('[box=requestbox]', params.box ?? '')
			.replace('/[[id=uuid]]', params.id ? `/${params.id}` : '')
}));

import { appLinksOf } from '#lib/features/home/app-links.ts';
import { caps } from '../../../support/go-personas.ts';

describe('appLinksOf', () => {
	it('leads the approvals to the approver queue in the own company', () => {
		expect(appLinksOf(caps([], { tier: 'owner' }), false).approvals).toBe(
			'/permission-requests/queue'
		);
	});

	it('has no queue link inside another company (Go answers tenant_scope_not_supported there)', () => {
		expect(appLinksOf(caps([], { tier: 'owner' }), true).approvals).toBeUndefined();
	});
});
