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
