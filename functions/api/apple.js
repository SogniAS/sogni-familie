// Cloudflare Pages: /api/apple (selve koden ligger i server/apple.mjs)
import { sync, check } from '../../server/apple.mjs';
export const onRequestPost = ({ request, env }) => sync(request, env);
export const onRequestGet = ({ env }) => check(env);
