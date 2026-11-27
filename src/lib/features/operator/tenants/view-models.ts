import type { TenantDto } from './types';

export function canSuspend(tenant: TenantDto): boolean {
	return tenant.status === 'active';
}

export function canActivate(tenant: TenantDto): boolean {
	return tenant.status === 'suspended';
}

/** The lifecycle statuses a company is in (Go's `status`), in the order the chips show them. */
export const COMPANY_STATUSES = ['active', 'suspended', 'pending'] as const;
export type CompanyStatus = (typeof COMPANY_STATUSES)[number];

/** A status the list knows, else none: a hand-edited `?status=` is "all", not an empty page. */
export function companyStatusOf(value: string | undefined): CompanyStatus | null {
	return COMPANY_STATUSES.find((s) => s === value) ?? null;
}

/** Go cuts a search at 100 bytes; the box stops a little before. */
export const COMPANY_SEARCH_MAX = 100;
