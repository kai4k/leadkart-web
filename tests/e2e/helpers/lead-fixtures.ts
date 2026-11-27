/**
 * A lead as Go answers it (the generated `CrmLeadDto`): every required field present, so the mock's contract check
 * accepts it. The ONE source of lead fixtures for the e2e, a11y and perf specs: when Go's lead contract changes, the
 * type below fails here (and only here) until the defaults follow it.
 */
import type { components } from '../../../src/lib/api/generated/openapi-types.ts';
import { TEST_TENANT_ID } from './fake-jwt';

export type CrmLeadFixture = components['schemas']['CrmLeadDto'];

export function crmLead(
	over: Partial<CrmLeadFixture> & Pick<CrmLeadFixture, 'id'>
): CrmLeadFixture {
	return {
		tenant_id: TEST_TENANT_ID,
		source: 'manual',
		stage: 'new',
		temperature: 'warm',
		contact_name: 'Mahesh Agarwal',
		phone_e164: '+919876543210',
		has_drug_licence: false,
		has_gst: false,
		gst_verified: false,
		created_at: '2026-11-20T10:00:00Z',
		...over
	};
}
