/**
 * A lead as Go answers it, from the generated `CrmLeadDto` (`fakeLead` in tests/support/fake): every field Go
 * requires is filled from the contract, so a field Go adds reaches every spec without an edit here. The ONE lead
 * builder of the e2e, a11y and perf specs that predate the generator; new specs call `fakeLead` directly.
 *
 * Pinned here: the company (the signed-in test tenant) and the lifecycle a spec that names only an id has always
 * seen (a new, warm, manual lead without a licence or GST); no optional field is added that the spec did not name.
 * Everything else is generated, seeded by the lead's id.
 */
import { fakeLead, type Overrides } from '../../support/fake/index.ts';
import type { CrmLeadDto } from '../../../src/lib/api/generated/openapi-zod.ts';
import { TEST_TENANT_ID } from './fake-jwt';

type LeadOverrides = Overrides<typeof CrmLeadDto>;

export function crmLead(over: LeadOverrides & { id: string }) {
	return fakeLead(
		{
			tenant_id: TEST_TENANT_ID,
			source: 'manual',
			stage: 'new',
			temperature: 'warm',
			has_drug_licence: false,
			has_gst: false,
			gst_verified: false,
			...over
		},
		{ include: [] }
	);
}
