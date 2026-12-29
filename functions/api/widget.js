// Cloudflare Pages: /api/widget (selve koden ligger i server/widget.mjs)
import widget from '../../server/widget.mjs';
export const onRequestGet = ({ request, env }) => widget(request, env);
