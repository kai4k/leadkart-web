/**
 * The enter-company form (ADR 0076 P3): a purpose from the pick-list and optional details. It refuses
 * what the BFF would refuse (`checkScopeReason` on the reason it composes), so a refusal is shown on the
 * details field before anything is sent. Messages are field codes or i18n keys (`field-error-copy.ts`).
 */
import { z } from 'zod';
import { checkScopeReason } from '#lib/api/scope-reason.ts';
import { composeScopeReason, isScopeReasonPurpose, SCOPE_REASON_NOTE_MAX } from './view-models';

export const enterScopeFormSchema = z
	.object({
		purpose: z.string().refine(isScopeReasonPurpose, 'form.required'),
		note: z.string().max(SCOPE_REASON_NOTE_MAX, 'form.tooLong')
	})
	.superRefine((values, ctx) => {
		if (!isScopeReasonPurpose(values.purpose) || values.note.length > SCOPE_REASON_NOTE_MAX) return;
		if (values.purpose === 'other' && values.note.trim() === '') {
			ctx.addIssue({ code: 'custom', path: ['note'], message: 'enterScope.errors.noteRequired' });
			return;
		}
		const check = checkScopeReason(composeScopeReason(values.purpose, values.note));
		if (check.ok) return;
		// one literal key per problem (the catalogue check reads them): the BFF's own codes, as the form says them
		if (check.problem === 'invalid_characters')
			ctx.addIssue({ code: 'custom', path: ['note'], message: 'enterScope.errors.characters' });
		else if (check.problem === 'too_long')
			ctx.addIssue({ code: 'custom', path: ['note'], message: 'form.tooLong' });
		else ctx.addIssue({ code: 'custom', path: ['note'], message: 'form.required' });
	});

export type EnterScopeFormValues = z.output<typeof enterScopeFormSchema>;
