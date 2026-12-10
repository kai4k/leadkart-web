/**
 * What the company's data misses and what that blocks (`GET /v1/data-completeness`), as Go sends it: the generated
 * contract, unchanged. `fields` is in the order Go owns (blocking first, then the most records); a batch field's
 * `records` counts the PRODUCTS with such a batch (the rows `?missing=batch.<field>` opens). No sentence comes from Go:
 * every line is worded here (`view-models.ts`, over `missing-field-copy.ts`).
 */
import type { z } from 'zod';
import { DataCompleteness as GoDataCompleteness } from '#lib/api/generated/contract/home.ts';

export const dataCompletenessSchema = GoDataCompleteness;
export type DataCompleteness = z.output<typeof dataCompletenessSchema>;
export type FieldGap = DataCompleteness['fields'][number];
export type RecordKind = FieldGap['kind'];
export type ToFixKind = DataCompleteness['to_fix'][number]['kind'];
