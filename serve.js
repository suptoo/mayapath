// Tiny local server:  node serve.js  ->  http://localhost:5173
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' };
const port = +process.env.PORT || 5173;

http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400).end(); return; }
  const file = path.join(root, rel === '/' ? 'index.html' : rel);
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end('Not found'); return; }
    // phones ask for audio in pieces
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range) {
      const from = range[1] ? +range[1] : Math.max(0, data.length - +range[2]);
      const to = range[1] && range[2] ? Math.min(+range[2], data.length - 1) : data.length - 1;
      if (from > to) { res.writeHead(416).end(); return; }
      res.writeHead(206, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Content-Range': `bytes ${from}-${to}/${data.length}`, 'Accept-Ranges': 'bytes' });
      res.end(data.subarray(from, to + 1));
      return;
    }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
