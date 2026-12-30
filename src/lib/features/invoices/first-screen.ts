/** What `/invoices` reads first on the server (`#lib/api/first-screen.ts`): the list pane's one page. */
import { seedList, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { readListSort, readUrlFilters } from '#lib/hooks/index.ts';
import { INVOICE_SORT } from './invoice-filters';
import { INVOICE_URL_FILTERS, INVOICES_LIST } from './list-config';
import { invoicesListRead } from './queries';
import { invoiceListParams } from './view-models';

export function invoicesFirstScreen({ url, via }: FirstScreenContext<unknown>): Seed[] {
	const filters = readUrlFilters(INVOICE_URL_FILTERS, url.searchParams, {
		accept: INVOICES_LIST.accept
	});
	const sort = readListSort(INVOICE_SORT, url.searchParams);
	return [seedList(invoicesListRead(invoiceListParams(filters, '', sort), via))];
}
