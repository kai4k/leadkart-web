/**
 * The lead the e2e, a11y and perf specs register is an answer Go could send (checked strict against the pinned
 * contract). That no spec writes a lead (or any DTO) literal of its own is held by `dto-literals.test.ts`.
 */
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
});
