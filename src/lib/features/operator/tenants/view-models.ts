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

/** The text a search matches: slug, display name and legal name, case-insensitively. */
export function matchesCompanySearch(tenant: TenantDto, query: string): boolean {
	const q = query.trim().toLowerCase();
	if (!q) return true;
	return [tenant.slug, tenant.display_name, tenant.legal_name].some((f) =>
		f.toLowerCase().includes(q)
	);
}

/** One test for the whole narrowing: the status chip AND the text typed. `null` when nothing narrows. */
export function companyFilter(
	status: CompanyStatus | null,
	query: string
): ((tenant: TenantDto) => boolean) | null {
	const q = query.trim();
	if (!status && !q) return null;
	return (t) => (!status || t.status === status) && matchesCompanySearch(t, q);
}

/** LeadKart's own company first (the one the operator is always in), then the rest in Go's order. */
export function platformFirst(
	tenants: readonly TenantDto[],
	isPlatform: (tenant: TenantDto) => boolean
): TenantDto[] {
	return [...tenants.filter(isPlatform), ...tenants.filter((t) => !isPlatform(t))];
}

/** The count of each status over every company, for the chips. */
export function statusCounts(tenants: readonly TenantDto[]): Record<CompanyStatus, number> {
	const counts: Record<CompanyStatus, number> = { active: 0, suspended: 0, pending: 0 };
	for (const t of tenants) counts[t.status] += 1;
	return counts;
}
