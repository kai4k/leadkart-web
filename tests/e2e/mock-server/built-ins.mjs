/**
 * Routes the mock Go API answers on its own, when a spec registered no fixture for them: saved list views (every
 * list that offers them reads them on mount, and they are stateful), a member's documents, a lead's contacts, licences and duplicates, bulk approve and the sign-in captcha's challenge. A registered fixture wins.
 * Shapes follow leadkart-go `api/openapi.yaml`.
 */

const MEMBERSHIP_ID = '00000000-0000-4000-8000-0000000000aa';
const VIEWS = '/api/v1/saved-views';
const ONE_VIEW = /^\/api\/v1\/saved-views\/([^/]+)$/;
const DOCUMENTS = /^\/api\/v1\/users\/[^/]+\/documents$/;
const LEAD_PARTS = /^\/api\/v1\/crm\/leads\/[^/]+\/(contacts|licences)$/;
const LEAD_DUPLICATES = /^\/api\/v1\/crm\/(leads\/[^/]+\/duplicates|lead-duplicates)$/;
const ARCHIVAL = /^\/api\/v1\/saved-views\/([^/]+)\/archivals$/;

/** @typedef {{id:string,list_key:string,name:string,visibility:string,payload:unknown,updated_at:string,archived:boolean}} View */
/** @typedef {{status:number,body?:unknown}} Answer */

/** @param {number} status @param {string} error @returns {Answer} */
const refusal = (status, error) => ({ status, body: { error, message: error } });

export function createBuiltIns() {
	/** @type {View[]} */
	let views = [];
	/** @type {Map<string, string>} list key → view id */
	const defaults = new Map();
	let made = 0;

	/** @param {string} listKey */
	const listOf = (listKey) => ({
		items: views
			.filter((v) => v.list_key === listKey && !v.archived)
			.map(({ id, name, visibility, payload, updated_at }) => ({
				id,
				name,
				visibility,
				mine: true,
				is_default: defaults.get(listKey) === id,
				payload,
				created_by_membership_id: MEMBERSHIP_ID,
				updated_at
			}))
	});

	/** @param {string} listKey @param {string} name @param {string} [ownId] */
	const taken = (listKey, name, ownId) =>
		views.some(
			(v) =>
				v.id !== ownId &&
				!v.archived &&
				v.list_key === listKey &&
				v.name.toLowerCase() === name.toLowerCase()
		);

	/**
	 * @param {string} method @param {string} pathname @param {URLSearchParams} search @param {string} body
	 * @returns {Answer | null} null: not one of these routes
	 */
	function handle(method, pathname, search, body) {
		const sent = () => JSON.parse(body || '{}');
		// Go without a captcha key: a sign-in goes through without one (a spec that wants it registers a challenge)
		if (method === 'GET' && pathname === '/api/v1/auth/login/challenges')
			return refusal(404, 'captcha_not_configured');
		// every open member reads their documents: none, unless a spec registers some
		if (method === 'GET' && DOCUMENTS.test(pathname))
			return { status: 200, body: { items: [], has_more: false } };
		// an open lead reads these, and a typed number is checked: none, unless a spec registers some
		if (method === 'GET' && LEAD_PARTS.test(pathname)) return { status: 200, body: { items: [] } };
		if (method === 'GET' && LEAD_DUPLICATES.test(pathname))
			return { status: 200, body: { items: [], hidden_matches: 0 } };
		if (method === 'GET' && pathname === VIEWS)
			return { status: 200, body: listOf(search.get('list_key') ?? '') };
		if (method === 'POST' && pathname === VIEWS) {
			const { list_key, name, visibility, payload } = sent();
			if (taken(list_key, name)) return refusal(409, 'view_name_taken');
			const id = `00000000-0000-4000-8000-${String(++made).padStart(12, '0')}`;
			const updated_at = new Date().toISOString();
			views.push({ id, list_key, name, visibility, payload, updated_at, archived: false });
			return { status: 201, body: { id } };
		}
		if (method === 'PUT' && pathname === '/api/v1/saved-view-defaults') {
			const { list_key, view_id } = sent();
			if (view_id === null) defaults.delete(list_key);
			else if (views.some((v) => v.id === view_id && !v.archived)) defaults.set(list_key, view_id);
			else return refusal(404, 'view_not_found');
			return { status: 200, body: listOf(list_key) };
		}
		const patched = method === 'PATCH' ? ONE_VIEW.exec(pathname)?.[1] : undefined;
		const archived = method === 'POST' ? ARCHIVAL.exec(pathname)?.[1] : undefined;
		if (patched || archived) {
			const view = views.find((v) => v.id === (patched ?? archived));
			if (!view || (patched && view.archived)) return refusal(404, 'view_not_found');
			if (archived) {
				view.archived = true;
				return { status: 204 };
			}
			const change = sent();
			if (change.name !== undefined && taken(view.list_key, change.name, view.id))
				return refusal(409, 'view_name_taken');
			Object.assign(view, change, { updated_at: new Date().toISOString() });
			return { status: 204 };
		}
		if (method === 'POST' && pathname === '/api/v1/orders/approvals/bulk-approve')
			return { status: 200, body: { approved: sent().approval_ids.length, skipped: [] } };
		return null;
	}

	return {
		handle,
		reset() {
			views = [];
			defaults.clear();
		}
	};
}
