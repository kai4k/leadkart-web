import type { SavedViewDto } from '#lib/features/saved-views/index.ts';

/** The catalogue's saved views of its demo list: one of the viewer's (their default) and one a teammate shared. */
export function demoSavedViews(listKey: string, me: string): SavedViewDto[] {
	const at = '2026-12-01T10:00:00Z';
	return [
		{
			id: '5a1f0c3e-7d21-4c55-9a0b-1c2d3e4f5a60',
			list_key: listKey,
			name: 'New in Indore',
			visibility: 'private',
			membership_id: me,
			payload: { v: 1, url: { stage: 'new', city: ['Indore'] }, page: {}, sort: 'name:asc' },
			is_default: false,
			created_at: at,
			updated_at: at
		},
		{
			id: '5a1f0c3e-7d21-4c55-9a0b-1c2d3e4f5a61',
			list_key: listKey,
			name: 'Contacted this month',
			visibility: 'team',
			membership_id: '5a1f0c3e-7d21-4c55-9a0b-1c2d3e4f5a62',
			payload: { v: 1, url: { stage: 'contacted' }, page: {} },
			is_default: false,
			created_at: at,
			updated_at: at
		}
	];
}
