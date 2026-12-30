/**
 * Gateway of the company's drug licences. The profile and statutory sections keep their server actions.
 * `tenantId` names the company whose licences these are; it is never in the browser's address.
 */
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	createdDrugLicenceSchema,
	drugLicenceListSchema,
	drugLicenceSchema,
	type DrugLicenceBody
} from './schemas';

const base = (tenantId: string) => `/v1/tenants/${seg(tenantId)}/drug-licences` as const;

export const listDrugLicences = (tenantId: string, signal?: AbortSignal, via?: LoadTransport) =>
	api.get(base(tenantId), drugLicenceListSchema, { signal, via });

export const addDrugLicence = (tenantId: string, body: DrugLicenceBody) =>
	api.createResource(base(tenantId), body, createdDrugLicenceSchema);

export const editDrugLicence = (
	tenantId: string,
	id: string,
	body: DrugLicenceBody & { expected_version: number }
) => api.putResource(`${base(tenantId)}/${seg(id)}`, body, drugLicenceSchema);

export const setDrugLicenceActive = (tenantId: string, id: string, active: boolean) =>
	api.postResource(
		`${base(tenantId)}/${seg(id)}/${active ? 'activations' : 'deactivations'}`,
		{},
		drugLicenceSchema
	);
