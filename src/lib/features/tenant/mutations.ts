import { ConflictError } from '#lib/api/errors.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import * as api from './api';
import { drugLicencesKey } from './queries';
import type { DrugLicenceBody } from './schemas';
import { drugLicenceRefusal } from './view-models-drug-licences';

/** A licence also answers what the company's data misses. */
const touched = (tenantId: string) => [drugLicencesKey(tenantId), queryRoots.completeness];

/** Adds a licence, or (with `target`) replaces the one the sheet opened, at the version it was read at. */
export function saveDrugLicenceMutation(tenantId: () => string) {
	return createResourceMutation({
		fn: async (v: { body: DrugLicenceBody; target?: { id: string; version: number } }) => {
			try {
				return v.target
					? await api.editDrugLicence(tenantId(), v.target.id, {
							...v.body,
							expected_version: v.target.version
						})
					: await api.addDrugLicence(tenantId(), v.body);
			} catch (err) {
				throw drugLicenceRefusal(err);
			}
		},
		invalidate: () => touched(tenantId()),
		invalidateOnError: (_v, error) =>
			error instanceof ConflictError ? [drugLicencesKey(tenantId())] : [],
		successToast: 'Drug licence saved',
		inlineErrors: true
	});
}

export function setDrugLicenceActiveMutation(tenantId: () => string) {
	return createResourceMutation({
		fn: (v: { id: string; active: boolean }) =>
			api.setDrugLicenceActive(tenantId(), v.id, v.active),
		invalidate: () => touched(tenantId()),
		successToast: 'Drug licence updated'
	});
}
