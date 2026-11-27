import { describe, expect, it } from 'vitest';
import {
	companyFilter,
	companyStatusOf,
	matchesCompanySearch,
	platformFirst,
	statusCounts
} from '#lib/features/operator/tenants/view-models.ts';
import type { TenantDto } from '#lib/features/operator/tenants/types.ts';

const company = (slug: string, status: TenantDto['status'], legal = `${slug} Pvt Ltd`) =>
	({ id: slug, slug, display_name: slug, legal_name: legal, status }) as unknown as TenantDto;

const SUNRISE = company('sunrise-pharma', 'active', 'Sunrise Pharmaceuticals Pvt Ltd');
const GANGA = company('ganga-remedies', 'suspended');
const PLATFORM = company('platform', 'active');
const NEW = company('new-co', 'pending');

describe('companyStatusOf', () => {
	it('reads a status the list knows', () => {
		expect(companyStatusOf('suspended')).toBe('suspended');
	});
	it('reads anything else as all, never an empty page', () => {
		expect(companyStatusOf('bogus')).toBeNull();
		expect(companyStatusOf(undefined)).toBeNull();
	});
});

describe('matchesCompanySearch', () => {
	it('matches slug, display name and legal name without regard to case', () => {
		expect(matchesCompanySearch(SUNRISE, 'SUNRISE')).toBe(true);
		expect(matchesCompanySearch(SUNRISE, 'pharmaceuticals')).toBe(true);
		expect(matchesCompanySearch(SUNRISE, 'ganga')).toBe(false);
	});
	it('an empty search matches every company', () => {
		expect(matchesCompanySearch(SUNRISE, '  ')).toBe(true);
	});
});

describe('companyFilter', () => {
	it('is nothing to test when nothing narrows', () => {
		expect(companyFilter(null, ' ')).toBeNull();
	});
	it('the status chip and the text must both hold', () => {
		const keep = companyFilter('active', 'sunrise')!;
		expect(keep(SUNRISE)).toBe(true);
		expect(keep(GANGA)).toBe(false);
		expect(companyFilter('suspended', 'sunrise')!(SUNRISE)).toBe(false);
	});
	it('a status alone narrows by status', () => {
		expect(companyFilter('pending', '')!(NEW)).toBe(true);
		expect(companyFilter('pending', '')!(SUNRISE)).toBe(false);
	});
});

describe('platformFirst', () => {
	it("puts LeadKart's own company first and keeps Go's order for the rest", () => {
		const isPlatform = (t: TenantDto) => t.slug === 'platform';
		expect(platformFirst([SUNRISE, PLATFORM, GANGA], isPlatform).map((t) => t.slug)).toEqual([
			'platform',
			'sunrise-pharma',
			'ganga-remedies'
		]);
	});
});

describe('statusCounts', () => {
	it('counts every status over every company, 0 for none', () => {
		expect(statusCounts([SUNRISE, GANGA, PLATFORM])).toEqual({
			active: 2,
			suspended: 1,
			pending: 0
		});
	});
});
