// Cloudflare Pages: /api/notify (selve koden ligger i server/notify.mjs)
import notify from '../../server/notify.mjs';
export const onRequestPost = ({ request, env }) => notify(request, env);
