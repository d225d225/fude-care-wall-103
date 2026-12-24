// 本機預覽伺服器：直接執行 apps_script/Code.gs（用 tests/gas_mock.js 模擬 Google 試算表）
// 啟動：node server.js → http://localhost:3281
// 正式給學生用的是 GitHub Pages ＋ Google Apps Script，不需要開這個伺服器。
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { createGas } = require('./tests/gas_mock');

const ROOT = __dirname;
const DOCS = path.join(ROOT, 'docs');
const DATA = path.join(ROOT, 'data');
const LOCAL_SETUP = path.join(ROOT, 'apps_script', '本機設定.local.gs');
const PORT = Number(process.env.PORT || 3281);

fs.mkdirSync(DATA, { recursive: true });
if (!fs.existsSync(LOCAL_SETUP)) {
  console.error('找不到 apps_script/本機設定.local.gs（名單與教師密碼），請參考 README。');
  process.exit(1);
}
const gas = createGas({ stateFile: path.join(DATA, 'local_state.json') });
gas.load(path.join(ROOT, 'apps_script', 'Code.gs'));
gas.load(LOCAL_SETUP);
if (!gas.state.props.SHEET_ID) { gas.ctx.setup(); gas.save(); }

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const reply = (status, body, type) => { res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(body); };

  if (url.pathname === '/api') {
    if (req.method === 'GET') {
      const out = gas.ctx.doGet({ parameter: Object.fromEntries(url.searchParams) }).getContent();
      gas.save(); return reply(200, out, 'application/json; charset=utf-8');
    }
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => {
      const out = gas.ctx.doPost({ postData: { contents: Buffer.concat(chunks).toString('utf8') } }).getContent();
      gas.save(); reply(200, out, 'application/json; charset=utf-8');
    });
    return;
  }
  const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
  const file = path.normalize(path.join(DOCS, rel));
  if (!file.startsWith(DOCS + path.sep) || !fs.existsSync(file)) return reply(404, 'not found', 'text/plain');
  reply(200, fs.readFileSync(file), MIME[path.extname(file)] || 'application/octet-stream');
}).listen(PORT, () => {
  console.log(`\n🎄 本機預覽：http://localhost:${PORT}（資料存在 data/，Ctrl + C 停止）\n`);
});
