// Cloudflare Pages: /api/apple-varsel, App Store Server Notifications V2 (selve koden ligger i server/apple.mjs)
import { notify } from '../../server/apple.mjs';
export const onRequestPost = ({ request, env }) => notify(request, env);
