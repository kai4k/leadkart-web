/**
 * Go's deactivation 422s on the deactivate dialog's own fields (LVR-M13): the named receiver refused
 * (`errors["handover.work.membership_id"]`) is the `work_member` field's error, the reports' manager refused
 * (`manager_not_eligible`, field-less) is the `reports_to` field's. Any other failure is returned as it came.
 */
import { ValidationError } from '#lib/api/errors.ts';

export function deactivateFieldError(err: unknown): unknown {
	if (!(err instanceof ValidationError)) return err;
	let fields: Record<string, string> | null = null;
	if (err.fields['handover.work.membership_id'])
		fields = { work_member: 'form.errors.handoverMemberLacksPermission' };
	else if (err.code === 'manager_not_eligible')
		fields = { reports_to: 'form.errors.handoverReportsToNotEligible' };
	if (!fields) return err;
	const mapped = new ValidationError(fields, err.status, err.detail, err.traceId);
	mapped.code = err.code;
	return mapped;
}
