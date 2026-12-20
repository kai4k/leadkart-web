import { onField } from '#lib/api/on-field.ts';

/** A number another licence has is said on the number; every other refusal is left as it is. */
export const drugLicenceRefusal = (err: unknown): unknown =>
	onField(err, { drug_licence_duplicate: 'number' });
