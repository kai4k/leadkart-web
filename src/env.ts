import { defineEnvVars } from '@sveltejs/kit/env';
import { checkedPublicOrigin } from '#lib/config/public-origin.ts';
import {
	checkedSupportHours,
	checkedSupportPhone,
	checkedSupportWhatsapp
} from '#lib/config/support-rules.ts';

/**
 * Server env contract. Values pass through untouched (`undefined` when
 * unset) — the Zod schema in `#lib/server/config.ts` owns validation +
 * defaults, so a missing GO_API_URL still surfaces as the clear Zod
 * error on first request and NODE_ENV defaults to 'production' (fail closed).
 */
export const variables = defineEnvVars({
	GO_API_URL: { schema: (input) => input },
	NODE_ENV: { schema: (input) => input },
	SCOPE_COOKIE_SECRET: { schema: (input) => input },
	ORIGIN: { schema: (input) => input },
	PROTOCOL_HEADER: { schema: (input) => input },
	HOST_HEADER: { schema: (input) => input },
	UPSTREAM_TIMEOUT_MS: { schema: (input) => input },
	// The web release every log line names (the image tag the deploy runs); config.ts requires it in production.
	WEB_RELEASE: { schema: (input) => input },
	// Read by adapter-node itself (the header the client address comes from behind the edge). The BFF reads it too: set,
	// the deployment sits behind the edge, so the edge's x-request-id is trusted as the correlation id, and an
	// X-Forwarded-For without it is warned about (client-address.ts).
	ADDRESS_HEADER: { schema: (input) => input },
	// read by adapter-node itself; config.ts checks it is at least 1M (a bulk import chunk passes the BFF)
	BODY_SIZE_LIMIT: { schema: (input) => input },
	// Public origin for the link-preview tags in src/app.html (%sveltekit.env.PUBLIC_SITE_URL%). Public + dynamic:
	// read when the server starts. SvelteKit substitutes the value into the template UNESCAPED, so the schema is where it
	// is made safe: exactly an origin passes (#lib/config/public-origin.ts), unset or empty gives '' (the URLs degrade to
	// root-relative), and anything else THROWS, so the server refuses to start in every environment. Production also
	// requires a value, and https (src/lib/server/config.ts).
	PUBLIC_SITE_URL: { public: true, schema: (input) => checkedPublicOrigin(input) },
	// the support channel (#lib/config/support-channel.ts): unset or empty is '' (hidden outside production)
	PUBLIC_SUPPORT_WHATSAPP: { public: true, schema: (input) => checkedSupportWhatsapp(input) },
	PUBLIC_SUPPORT_PHONE: { public: true, schema: (input) => checkedSupportPhone(input) },
	PUBLIC_SUPPORT_HOURS: { public: true, schema: (input) => checkedSupportHours(input) }
});
