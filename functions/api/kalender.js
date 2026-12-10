// Cloudflare Pages: /api/kalender (selve koden ligger i server/kalender.mjs)
import kalender from '../../server/kalender.mjs';
export const onRequestGet = ({ request, env }) => kalender(request, env);
