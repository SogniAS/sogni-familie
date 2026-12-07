// Cloudflare Pages: /api/manifest?t=… gir den delte barne-lenken sin egen hjemskjerm-app (trengs for varsler på iPhone).
// /api/manifest?k=… gir barnas egen app (meg.html) sin hjemskjerm-app.
export const onRequestGet = ({ request }) => {
  const p = new URL(request.url).searchParams, t = p.get('t') || '', k = p.get('k') || '';
  const kid = /^[a-f0-9]{24,64}$/.test(k), tok = kid ? k : t;
  if (!/^[a-f0-9]{24,64}$/.test(tok)) return new Response('{}', { status: 400, headers: { 'content-type': 'application/manifest+json' } });
  const m = kid
    ? { id: '/meg/' + k.slice(0, 8), name: 'Min SOGNI', short_name: 'Min SOGNI', start_url: '/meg.html?k=' + k }
    : { id: '/barn/' + t.slice(0, 8), name: 'SOGNI · barnets plan', short_name: 'Barnets plan', start_url: '/barn.html?t=' + t };
  Object.assign(m, { lang: 'nb', scope: '/', display: 'standalone', background_color: '#f8f5f0', theme_color: '#f8f5f0',
    icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }] });
  return new Response(JSON.stringify(m), { headers: { 'content-type': 'application/manifest+json', 'cache-control': 'no-store' } });
};
