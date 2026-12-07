// Cloudflare Pages: /api/brev (selve koden ligger i server/brev.mjs)
import handler from '../../server/brev.mjs';
export const onRequestPost = ({ request, env }) => handler(request, env);
