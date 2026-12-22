// node tools/serve.cjs [folder] [port]  — serves the page; also used by the film and check scripts
const http = require('http'), fs = require('fs'), path = require('path');
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css' };
exports.serve = (root, port = 0) => new Promise((done, fail) => { const base = path.resolve(root), srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]), p = path.join(base, u === '/' ? 'index.html' : u); if (p !== base && !p.startsWith(base + path.sep)) { r.writeHead(403); return r.end(); }
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); });
  srv.on('error', fail); srv.listen(port, '127.0.0.1', () => done({ url: `http://localhost:${srv.address().port}/`, close: () => srv.close() })); });
// software rendering, so the scripts also run on machines without a graphics card
exports.browser = () => require('playwright').chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
if (require.main === module) { const [, , root = '.', port = 8000] = process.argv; exports.serve(root, +port).then(s => console.log(`Open ${s.url}  (Ctrl+C to stop)`)).catch(e => { console.error(e.message); process.exit(1); }); }
