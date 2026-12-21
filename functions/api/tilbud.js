// Cloudflare Pages: /api/tilbud (selve koden ligger i server/tilbud.mjs)
import handler from '../../server/tilbud.mjs';
export const onRequestGet = ({ request, env }) => handler(request, env);
