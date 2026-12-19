/** The registers' Go queries, from what the URL, the search box and the sort menu hold. */
import type { ListBatchRegisterParams, ListMovementRegisterParams, MovementType } from './schemas';
import { SEARCH_MAX } from '#lib/utils/search-text.ts';
import { goText } from './view-models';

export type BatchRegisterUrlFilters = {
	product_id?: string;
	status?: string;
	has_stock?: string;
	expiring_within_days?: string;
	expiry_from?: string;
	expiry_to?: string;
	maker?: string;
};

export type MovementRegisterUrlFilters = {
	type?: string[];
	product_id?: string;
	batch_id?: string;
	occurred_from?: string;
	occurred_to?: string;
};

/** The entries that hold something: an absent or blank filter is not sent. */
const given = <T extends object>(params: T): T =>
	Object.fromEntries(
		Object.entries(params).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length))
	) as T;

export function batchRegisterParams(
	filters: BatchRegisterUrlFilters,
	typed = '',
	sort?: string
): ListBatchRegisterParams {
	const q = goText(SEARCH_MAX)(typed) ? typed.trim() : '';
	return given<ListBatchRegisterParams>({
		product_id: filters.product_id,
		status: filters.status as ListBatchRegisterParams['status'],
		has_stock: filters.has_stock === 'true' || undefined,
		expiring_within_days:
			filters.expiring_within_days === undefined || filters.expiring_within_days === ''
				? undefined
				: Number(filters.expiring_within_days),
		expiry_from: filters.expiry_from,
		expiry_to: filters.expiry_to,
		maker: filters.maker?.trim() || undefined,
		q: q || undefined,
		sort
	});
}

export function movementRegisterParams(
	filters: MovementRegisterUrlFilters,
	sort?: string
): ListMovementRegisterParams {
	return given<ListMovementRegisterParams>({
		type: filters.type as MovementType[] | undefined,
		product_id: filters.product_id,
		batch_id: filters.batch_id,
		occurred_from: filters.occurred_from,
		occurred_to: filters.occurred_to,
		sort
	});
}
