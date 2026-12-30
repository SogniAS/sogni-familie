// Bare for emulatortesten: kjører server/widget.mjs på testmaskinen, siden forhåndsvisningene i Cloudflare ikke har nøkkelen til databasen.
import { createServer } from 'node:http';
import widget from '../server/widget.mjs';
createServer(async (q, r) => {
  const s = await widget(new Request('http://127.0.0.1' + q.url, { headers: { authorization: q.headers.authorization || '' } }), process.env);
  console.log(new Date().toISOString().slice(11, 19), s.status);
  r.writeHead(s.status, Object.fromEntries(s.headers)); r.end(await s.text());
}).listen(8787, '127.0.0.1');
