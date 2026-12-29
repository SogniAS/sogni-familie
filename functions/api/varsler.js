// Cloudflare Pages: /api/varsler (selve koden ligger i server/varsler.mjs)
import varsler from '../../server/varsler.mjs';
export const onRequestPost = ({ request, env }) => varsler(request, env);
