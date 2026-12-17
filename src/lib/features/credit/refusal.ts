/**
 * Go's refusal of a line of a settlement, said on the line of the form it came from.
 */
import { onLines } from '#lib/api/on-field.ts';
import { ValidationError } from '#lib/api/errors.ts';
import type { SettlementLine } from '#lib/utils/applications.ts';

/**
 * Go names a refused line by its place in what was SENT (`applications[1].amount_paise`, `applications[1].target_id`),
 * and only the lines above 0 were sent: the refusal is read back onto the line of the form it came from, and kept under
 * `field` (`<field>.3`, and the first under `<field>`), where the editor says it on the line.
 */
export function settlementRefusal(
	err: unknown,
	lines: readonly SettlementLine[],
	field: string
): unknown {
	const sent = lines.flatMap((l, i) => (l.amount_rupees > 0 ? [i] : []));
	const mapped = onLines(err, 'applications', (n) => sent[n] ?? n);
	if (field === 'applications' || !(mapped instanceof ValidationError) || mapped === err)
		return mapped;
	const fields = Object.fromEntries(
		Object.entries(mapped.fields).map(([k, v]) => [
			k === 'applications' || k.startsWith('applications.')
				? field + k.slice('applications'.length)
				: k,
			v
		])
	);
	const renamed = new ValidationError(fields, mapped.status, mapped.detail, mapped.traceId);
	renamed.code = mapped.code;
	return renamed;
}
