// Cloudflare Pages: /api/apple (selve koden ligger i server/apple.mjs)
import { sync } from '../../server/apple.mjs';
export const onRequestPost = ({ request, env }) => sync(request, env);
