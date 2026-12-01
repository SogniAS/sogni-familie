// Cloudflare Pages: /api/manifest?t=… gir den delte barne-lenken sin egen hjemskjerm-app (trengs for varsler på iPhone).
export const onRequestGet = ({ request }) => {
  const t = new URL(request.url).searchParams.get('t') || '';
  if (!/^[a-f0-9]{24,64}$/.test(t)) return new Response('{}', { status: 400, headers: { 'content-type': 'application/manifest+json' } });
  const m = { id: '/barn/' + t.slice(0, 8), name: 'SOGNI · barnets plan', short_name: 'Barnets plan', lang: 'nb', start_url: '/barn.html?t=' + t, scope: '/',
    display: 'standalone', background_color: '#f8f5f0', theme_color: '#f8f5f0',
    icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }] };
  return new Response(JSON.stringify(m), { headers: { 'content-type': 'application/manifest+json', 'cache-control': 'no-store' } });
};
