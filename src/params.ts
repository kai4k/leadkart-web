import { defineParams } from '@sveltejs/kit/params';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Route param matchers (`[id=uuid]`). A record id is a UUID: anything else (`/orders/quotations`) matches no
 * detail route, so it never reaches Go as an id and the app's not-found page answers it.
 */
export const params = defineParams({
	uuid: (param: string) => (UUID.test(param) ? param : undefined)
});
