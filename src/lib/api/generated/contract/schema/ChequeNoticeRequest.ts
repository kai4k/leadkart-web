/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ChequeNoticeRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ChequeNoticeRequest = /*#__PURE__*/ z
	.object({ sent_on: /*#__PURE__*/ z.string(), served_on: /*#__PURE__*/ z.string() })
	.partial()
	.passthrough();
