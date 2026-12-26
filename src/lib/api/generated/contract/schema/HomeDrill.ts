/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `HomeDrill` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const HomeDrill = /*#__PURE__*/ z
	.object({
		app: /*#__PURE__*/ z.string(),
		filters: /*#__PURE__*/ z.record(
			/*#__PURE__*/ z.string(),
			/*#__PURE__*/ z.array(/*#__PURE__*/ z.string())
		),
		page_state: /*#__PURE__*/ z
			.object({ members: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()) })
			.partial()
			.passthrough()
	})
	.partial()
	.passthrough();
