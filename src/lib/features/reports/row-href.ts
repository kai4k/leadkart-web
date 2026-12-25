/** Where a report row's record opens; beside the view model, which may not read `$app`. */
import { resolve } from '$app/paths';
import type { ResolvedPathname } from '$app/types';
import type { ReportRefDto } from './schemas';

export function rowHref(ref: ReportRefDto): ResolvedPathname {
	if (ref.kind === 'bill') return resolve('/(app)/purchase/bills/[[id=uuid]]', { id: ref.id });
	if (ref.kind === 'debit_note')
		return resolve('/(app)/purchase/returns/[[id=uuid]]', { id: ref.id });
	return resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', { kind: 'orders', id: ref.id });
}
