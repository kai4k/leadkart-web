/** A box's read without its page: `sort` and the filters are the approver queue's only (§5bs). */
export interface PermissionRequestListParams {
	role?: 'requester' | 'approver';
	sort?: string;
	/** membership ids */
	requester?: string[];
	/** business days, inclusive */
	created_from?: string;
	created_to?: string;
}
