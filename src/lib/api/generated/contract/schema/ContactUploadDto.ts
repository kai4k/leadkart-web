/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ContactUploadDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ContactUploadApprovalDto } from './ContactUploadApprovalDto';
import { ContactUploadStateCountsDto } from './ContactUploadStateCountsDto';

export const ContactUploadDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		file_name: /*#__PURE__*/ z.string(),
		rows: /*#__PURE__*/ z.number().int(),
		created: /*#__PURE__*/ z.number().int(),
		uploaded_by_membership_id: /*#__PURE__*/ z.string().uuid(),
		uploaded_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		state: /*#__PURE__*/ z.enum(['open', 'approving', 'approved']),
		state_counts: /*#__PURE__*/ ContactUploadStateCountsDto.optional(),
		approval: /*#__PURE__*/ ContactUploadApprovalDto.nullable()
	})
	.passthrough();
