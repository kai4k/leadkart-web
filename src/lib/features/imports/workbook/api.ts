/**
 * Gateway for the workbook kinds (ADR 0081): one chunk of rows to a per-row bulk endpoint (`POST /v1/<app>/<kind>/bulk`,
 * a dry run or a commit), every row's answer read as the row shape every kind shares (`RowAnswer`). A sheet that lands
 * as several kinds is sent kind by kind by `workbook-land.ts`. Only the lazy
 * workbook import pages read it: nothing of it rides a first load (the users gateway reads `../api.ts`).
 */
import { api } from '#lib/api/bff-client.ts';
import { BulkLandingAnswer } from '#lib/api/generated/contract/purchase.ts';
import { SchemaError } from '#lib/api/api-errors.ts';
import type { BulkImportBody, RowAnswer } from '../types.ts';

/** The per-row bulk endpoints (the workbook kinds, ADR 0081). */
export type LandingPath =
	| '/v1/purchase/suppliers/bulk'
	| '/v1/inventory/products/bulk'
	| '/v1/inventory/batches/bulk'
	| '/v1/crm/customers/bulk'
	| '/v1/orders/customer-accounts/bulk'
	| '/v1/orders/opening-receivables/bulk'
	| '/v1/purchase/opening-payables/bulk'
	| '/v1/crm/leads/bulk'
	| '/v1/crm/follow-ups/bulk';

/** One row as Go landed it (or would: a dry run): its state, record, reasons, notes and gaps. */
export type LandedRow = ReturnType<typeof BulkLandingAnswer.parse>['results'][number];

/** A per-row row: its state, its reasons by field (`''`: a reason that names no field), notes and gaps. */
export function landedAnswer(row: LandedRow): RowAnswer {
	const answer: RowAnswer = { index: row.index, state: row.state };
	if (row.id) answer.id = row.id;
	if (row.reasons?.length) {
		const errors: Record<string, string[]> = {};
		for (const reason of row.reasons) (errors[reason.field ?? ''] ??= []).push(reason.code);
		answer.errors = errors;
	}
	if (row.notes?.length)
		answer.notes = row.notes.map(({ field, code, original }) =>
			original === undefined ? { field, code } : { field, code, original }
		);
	if (row.missing_fields?.length) answer.missing = row.missing_fields.map((gap) => gap.field);
	// the values it takes, as the sheet names them (`workbook-land.ts`: each with the kind that took it)
	if (row.takes?.length) answer.takes = { key: row.source_key, values: row.takes };
	return answer;
}

/**
 * POST one chunk of a per-row kind: every row as Go landed it. `commandId` as `sendChunk`'s (`../api.ts`). Any failure
 * (409 `import_conflict`, 413, 429…) stays an error. The chunk always names its import (the draft's id, a dry run's
 * too: Go mints one only when a dry run names none), so an answer for another import is not the contract; nor is one
 * that does not answer every row sent exactly once, by its place in the chunk (the CLI's `land` refuses it too).
 */
export async function landRows<Row>(
	path: LandingPath,
	body: BulkImportBody<Row>,
	commandId: string
): Promise<LandedRow[]> {
	const { import_id, results } = await api.postJson(path, body, BulkLandingAnswer, {
		headers: { 'X-Command-Id': commandId },
		resendSafe: body.dry_run
	});
	if (import_id !== body.import_id)
		throw new SchemaError(path, [
			{ path: 'import_id', message: `answered import ${import_id}, sent ${body.import_id}` }
		]);
	const sent = body.rows.length;
	const places = new Set(results.map((row) => row.index));
	if (
		results.length !== sent ||
		places.size !== sent ||
		results.some((r) => r.index < 0 || r.index >= sent)
	)
		throw new SchemaError(path, [
			{ path: 'results', message: `answered ${results.length} rows, sent ${sent}` }
		]);
	return results;
}
