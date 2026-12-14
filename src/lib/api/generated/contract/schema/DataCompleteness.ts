/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DataCompleteness` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ImportRowKind } from './ImportRowKind';
import { MissingFieldGap } from './MissingFieldGap';

export const DataCompleteness = /*#__PURE__*/ z
	.object({
		kinds: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					kind: /*#__PURE__*/ z.enum([
						'product',
						'batch',
						'supplier',
						'customer',
						'opening_receivable',
						'opening_payable'
					]),
					total: /*#__PURE__*/ z.number().int().gte(0),
					incomplete: /*#__PURE__*/ z.number().int().gte(0)
				})
				.passthrough()
		),
		fields: /*#__PURE__*/ z.array(
			/*#__PURE__*/ MissingFieldGap.and(
				/*#__PURE__*/ z
					.object({
						kind: /*#__PURE__*/ z.enum([
							'product',
							'batch',
							'supplier',
							'customer',
							'opening_receivable',
							'opening_payable'
						]),
						records: /*#__PURE__*/ z.number().int().gte(1)
					})
					.passthrough()
			)
		),
		to_fix: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({ kind: ImportRowKind, rows: /*#__PURE__*/ z.number().int().gte(1) })
				.passthrough()
		),
		company: /*#__PURE__*/ z
			.object({ missing: /*#__PURE__*/ z.array(MissingFieldGap) })
			.passthrough()
	})
	.passthrough();
