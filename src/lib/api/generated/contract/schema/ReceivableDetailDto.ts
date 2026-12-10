/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReceivableDetailDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PaymentReminderDto } from './PaymentReminderDto';
import { ReceivableDto } from './ReceivableDto';

export const ReceivableDetailDto = /*#__PURE__*/ ReceivableDto.and(
	/*#__PURE__*/ z.object({ reminders: /*#__PURE__*/ z.array(PaymentReminderDto) }).passthrough()
);
