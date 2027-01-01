/** Each list's Export sends that list's filters and the format to its own route, never a page of it. */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { exportBatches, exportProducts } from '#lib/features/inventory/api.ts';
import { exportInvoices } from '#lib/features/invoices/api.ts';
import { exportLeads, exportReminders } from '#lib/features/leads/api.ts';
import {
	exportCustomerAccounts,
	exportOrders,
	exportQuotations
} from '#lib/features/orders/api.ts';
import {
	exportReceivables,
	exportCheques,
	exportDepositSlips
} from '#lib/features/payments/api.ts';
import {
	exportPayables,
	exportSuppliers,
	exportPurchaseOrders,
	exportGoodsReceipts,
	exportBills,
	exportDebitNotes,
	exportSupplierPayments,
	exportMaterials,
	exportJobWorkChallans
} from '#lib/features/purchase/api.ts';

import { exportReceipts } from '#lib/features/credit/api.ts';

afterEach(() => vi.unstubAllGlobals());

const paged = { q: 'abc', cursor: 'next', page_size: 25 };
// not every list has a text search: the gateway forwards whatever it is given
const q: Record<string, string> = { q: 'abc' };

describe('the list export gateways', () => {
	it.each([
		['exportProducts', '/v1/inventory/products/export', () => exportProducts(paged, 'csv')],
		['exportBatches', '/v1/inventory/batches/export', () => exportBatches(paged, 'csv')],
		['exportInvoices', '/v1/orders/invoices/export', () => exportInvoices(q, 'csv')],
		['exportLeads', '/v1/crm/leads/export', () => exportLeads(q, 'csv')],
		[
			'exportCustomerAccounts',
			'/v1/orders/customer-accounts/export',
			() => exportCustomerAccounts(q, 'csv')
		],
		['exportOrders', '/v1/orders/orders/export', () => exportOrders(q, 'csv')],
		['exportReceivables', '/v1/orders/receivables/export', () => exportReceivables(q, 'csv')],
		['exportPayables', '/v1/purchase/payables/export', () => exportPayables(q, 'csv')],
		['exportQuotations', '/v1/orders/quotations/export', () => exportQuotations(q, 'csv')],
		['exportCheques', '/v1/orders/cheques/export', () => exportCheques(q, 'csv')],
		['exportDepositSlips', '/v1/orders/deposit-slips/export', () => exportDepositSlips(q, 'csv')],
		['exportReceipts', '/v1/orders/receipts/export', () => exportReceipts(q, 'csv')],
		['exportReminders', '/v1/crm/reminders/export', () => exportReminders(q, 'csv')],
		['exportSuppliers', '/v1/purchase/suppliers/export', () => exportSuppliers(q, 'csv')],
		['exportPurchaseOrders', '/v1/purchase/orders/export', () => exportPurchaseOrders(q, 'csv')],
		[
			'exportGoodsReceipts',
			'/v1/purchase/goods-receipts/export',
			() => exportGoodsReceipts(q, 'csv')
		],
		['exportBills', '/v1/purchase/bills/export', () => exportBills(q, 'csv')],
		['exportDebitNotes', '/v1/purchase/debit-notes/export', () => exportDebitNotes(q, 'csv')],
		[
			'exportSupplierPayments',
			'/v1/purchase/payments/export',
			() => exportSupplierPayments(q, 'csv')
		],
		['exportMaterials', '/v1/purchase/materials/export', () => exportMaterials(q, 'csv')],
		[
			'exportJobWorkChallans',
			'/v1/purchase/job-work-challans/export',
			() => exportJobWorkChallans(q, 'csv')
		]
	])('%s posts the list filters and the format', async (_name, path, run) => {
		const fetch = vi.fn(() =>
			Promise.resolve(
				Response.json({ id: '00000000-0000-4000-8000-000000000001' }, { status: 202 })
			)
		);
		vi.stubGlobal('fetch', fetch);
		await run();
		expect(fetch).toHaveBeenCalledWith(
			`/api${path}?q=abc&format=csv`,
			expect.objectContaining({ method: 'POST' })
		);
	});
});
