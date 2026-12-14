/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListCreditNotesResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CreditNoteDto } from './CreditNoteDto';

export const ListCreditNotesResponse = /*#__PURE__*/ z
	.object({ credit_notes: /*#__PURE__*/ z.array(CreditNoteDto) })
	.passthrough();
