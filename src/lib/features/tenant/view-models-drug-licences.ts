/** Pure shapes of the drug licence list and its form. */
import { onField } from '#lib/api/on-field.ts';
import { formatDate } from '#lib/utils/format.ts';
import type { DrugLicence, DrugLicenceBody, drugLicenceFormSchema } from './schemas';
import type { z } from 'zod';

const STATUS = {
	active: { label: 'Active', variant: 'success' },
	expired: { label: 'Expired', variant: 'danger' },
	inactive: { label: 'Inactive', variant: 'warning' }
} as const;

export const DRUG_LICENCE_STATUS_OPTIONS = Object.entries(STATUS).map(([value, s]) => ({
	value,
	label: s.label
}));

/** A licence with no end date sorts after every dated one. */
const OPEN_ENDED = '9999-12-31';

/** Every licence as a row, the soonest to end first. */
export function drugLicenceRows(items: readonly DrugLicence[]) {
	return [...items]
		.sort((a, b) => (a.valid_to ?? OPEN_ENDED).localeCompare(b.valid_to ?? OPEN_ENDED))
		.map((l) => ({
			id: l.id,
			number: l.number,
			forms: l.forms.join(', '),
			validity: l.valid_to
				? `${formatDate(l.valid_from)} to ${formatDate(l.valid_to)}`
				: `From ${formatDate(l.valid_from)} · No end`,
			state: l.status,
			status: STATUS[l.status],
			licence: l
		}));
}
export type DrugLicenceRow = ReturnType<typeof drugLicenceRows>[number];

/** The form's starting values: the licence being edited, or blank. */
export function drugLicenceFormValues(l: DrugLicence | null) {
	return {
		forms: [...(l?.forms ?? [])],
		number: l?.number ?? '',
		issuing_state_code: l?.issuing_state_code ?? '',
		valid_from: l?.valid_from ?? '',
		valid_to: l?.valid_to ?? ''
	};
}

export function drugLicenceBody(v: z.output<typeof drugLicenceFormSchema>): DrugLicenceBody {
	const { valid_to, ...rest } = v;
	return valid_to ? { ...rest, valid_to } : rest;
}

/** A number another licence has is said on the number; every other refusal is left as it is. */
export const drugLicenceRefusal = (err: unknown): unknown =>
	onField(err, { drug_licence_duplicate: 'number' });
