/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DataCompleteness` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { MissingFieldGap } from './MissingFieldGap';

export const DataCompleteness = /*#__PURE__*/ z
	.object({
		kinds: z.array(
			z
				.object({
					kind: z.enum(['product', 'batch', 'supplier', 'customer']),
					total: z.number().int().gte(0),
					incomplete: z.number().int().gte(0)
				})
				.passthrough()
		),
		fields: z.array(
			MissingFieldGap.and(
				z
					.object({
						kind: z.enum(['product', 'batch', 'supplier', 'customer']),
						records: z.number().int().gte(1)
					})
					.passthrough()
			)
		),
		to_fix: z.array(
			z
				.object({
					kind: z.enum(['suppliers', 'products', 'batches', 'customer_accounts', 'opening_bills']),
					rows: z.number().int().gte(1)
				})
				.passthrough()
		),
		company: z.object({ missing: z.array(MissingFieldGap) }).passthrough()
	})
	.passthrough();
