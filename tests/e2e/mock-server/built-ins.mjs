/**
 * Routes the mock Go API answers on its own, when a spec registered no fixture for them: saved list views (every
 * list that offers them reads them on mount, and they are stateful), a member's documents, a lead's contacts, licences and duplicates, bulk approve and the sign-in captcha's challenge. A registered fixture wins.
 * Shapes follow leadkart-go `api/openapi.yaml`.
 */

const MEMBERSHIP_ID = '00000000-0000-4000-8000-0000000000aa';
const VIEWS = '/api/v1/saved-views';

/** @typedef {{id:string,list_key:string,name:string,visibility:string,payload:unknown,updated_at:string,archived:boolean,alerts?:boolean}} View */
/** @typedef {{status:number,body?:unknown}} Answer */
/** @typedef {{match: RegExpExecArray, search: URLSearchParams, sent: () => any}} Call */
/**
 * `example` is a request the route answers: the unit test sends each one (on a mock holding one saved view) and holds the answer to Go's
 * contract, so a new route cannot be added without being checked.
 * @typedef {{method:string, path:RegExp, example:{path:string, body?:unknown}, answer:(call: Call) => Answer}} Route
 */

/** @param {number} status @param {string} error @returns {Answer} */
const refusal = (status, error) => ({ status, body: { error, message: error } });

/** The first view a test makes (ids count up from 1). */
const FIRST_VIEW = '00000000-0000-4000-8000-000000000001';
const SOME_ID = '00000000-0000-4000-8000-000000000002';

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
			.map(({ id, name, visibility, payload, updated_at, alerts = false }) => ({
				alerts,
				id,
				name,
				visibility,
				mine: true,
				is_default: defaults.get(listKey) === id,
				payload,
				created_by_membership_id: MEMBERSHIP_ID,
				updated_at
			})),
		has_more: false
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

	/** @type {Route[]} */
	const routes = [
		// Go without a captcha key: a sign-in goes through without one (a spec that wants it registers a challenge)
		{
			method: 'GET',
			path: /^\/api\/v1\/auth\/login\/challenges$/,
			example: { path: '/api/v1/auth/login/challenges' },
			answer: () => refusal(404, 'captcha_not_configured')
		},
		// every open member reads their documents: none, unless a spec registers some
		{
			method: 'GET',
			path: /^\/api\/v1\/users\/[^/]+\/documents$/,
			example: { path: `/api/v1/users/${SOME_ID}/documents` },
			answer: () => ({ status: 200, body: { items: [], has_more: false } })
		},
		// an open lead reads these, and a typed number is checked: none, unless a spec registers some
		{
			method: 'GET',
			path: /^\/api\/v1\/crm\/leads\/[^/]+\/contacts$/,
			example: { path: `/api/v1/crm/leads/${SOME_ID}/contacts` },
			answer: () => ({ status: 200, body: { items: [] } })
		},
		{
			method: 'GET',
			path: /^\/api\/v1\/crm\/leads\/[^/]+\/licences$/,
			example: { path: `/api/v1/crm/leads/${SOME_ID}/licences` },
			answer: () => ({ status: 200, body: { items: [] } })
		},
		{
			method: 'GET',
			path: /^\/api\/v1\/crm\/leads\/[^/]+\/duplicates$/,
			example: { path: `/api/v1/crm/leads/${SOME_ID}/duplicates` },
			answer: () => ({ status: 200, body: { items: [], hidden_matches: 0 } })
		},
		{
			method: 'GET',
			path: /^\/api\/v1\/crm\/lead-duplicates$/,
			example: { path: '/api/v1/crm/lead-duplicates' },
			answer: () => ({ status: 200, body: { items: [], hidden_matches: 0 } })
		},
		{
			method: 'GET',
			path: /^\/api\/v1\/saved-views$/,
			example: { path: `${VIEWS}?list_key=leads` },
			answer: ({ search }) => ({ status: 200, body: listOf(search.get('list_key') ?? '') })
		},
		{
			method: 'POST',
			path: /^\/api\/v1\/saved-views$/,
			example: {
				path: VIEWS,
				body: { list_key: 'leads', name: 'Mine', visibility: 'private', payload: {} }
			},
			answer: ({ sent }) => {
				const { list_key, name, visibility, payload } = sent();
				if (taken(list_key, name)) return refusal(409, 'view_name_taken');
				const id = `00000000-0000-4000-8000-${String(++made).padStart(12, '0')}`;
				const updated_at = new Date().toISOString();
				views.push({ id, list_key, name, visibility, payload, updated_at, archived: false });
				return { status: 201, body: { id } };
			}
		},
		{
			method: 'PUT',
			path: /^\/api\/v1\/saved-view-defaults$/,
			example: {
				path: '/api/v1/saved-view-defaults',
				body: { list_key: 'leads', view_id: FIRST_VIEW }
			},
			answer: ({ sent }) => {
				const { list_key, view_id } = sent();
				if (view_id === null) defaults.delete(list_key);
				else if (views.some((v) => v.id === view_id && !v.archived))
					defaults.set(list_key, view_id);
				else return refusal(404, 'view_not_found');
				return { status: 200, body: listOf(list_key) };
			}
		},
		{
			method: 'PATCH',
			path: /^\/api\/v1\/saved-views\/([^/]+)$/,
			example: { path: `${VIEWS}/${FIRST_VIEW}`, body: { name: 'Renamed' } },
			answer: ({ match, sent }) => {
				const view = views.find((v) => v.id === match[1]);
				if (!view || view.archived) return refusal(404, 'view_not_found');
				const change = sent();
				if (change.name !== undefined && taken(view.list_key, change.name, view.id))
					return refusal(409, 'view_name_taken');
				Object.assign(view, change, { updated_at: new Date().toISOString() });
				return { status: 204 };
			}
		},
		{
			method: 'POST',
			path: /^\/api\/v1\/saved-views\/([^/]+)\/archivals$/,
			example: { path: `${VIEWS}/${FIRST_VIEW}/archivals` },
			answer: ({ match }) => {
				const view = views.find((v) => v.id === match[1]);
				if (!view) return refusal(404, 'view_not_found');
				view.archived = true;
				return { status: 204 };
			}
		},
		{
			method: 'POST',
			path: /^\/api\/v1\/orders\/approvals\/bulk-approve$/,
			example: {
				path: '/api/v1/orders/approvals/bulk-approve',
				body: { approval_ids: [SOME_ID] }
			},
			answer: ({ sent }) => ({
				status: 200,
				body: { approved: sent().approval_ids.length, skipped: [] }
			})
		}
	];

	return {
		routes,
		/**
		 * @param {string} method @param {string} pathname @param {URLSearchParams} search @param {string} body
		 * @returns {Answer | null} null: not one of these routes
		 */
		handle(method, pathname, search, body) {
			for (const route of routes) {
				const match = route.method === method ? route.path.exec(pathname) : null;
				if (match) return route.answer({ match, search, sent: () => JSON.parse(body || '{}') });
			}
			return null;
		},
		reset() {
			views = [];
			defaults.clear();
			made = 0;
		}
	};
}
