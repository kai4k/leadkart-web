/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreditNoteDetailDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { CreditNoteDto } from './CreditNoteDto';

export const CreditNoteDetailDto = /*#__PURE__*/ CreditNoteDto.and(
	/*#__PURE__*/ z
		.object({
			against: /*#__PURE__*/ z
				.object({
					kind: /*#__PURE__*/ z.enum(['invoice', 'opening_bill']),
					id: /*#__PURE__*/ z.string().uuid(),
					number: /*#__PURE__*/ z.string(),
					date: /*#__PURE__*/ z.string().datetime({ offset: true })
				})
				.passthrough()
		})
		.passthrough()
);
