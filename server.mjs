#!/usr/bin/env node
/* ══════════════════════════════════════════════════════════════════════
   诗镜 · server.mjs —— 零依赖本机服务
     1) 静态站点 http://127.0.0.1:5177/
     2) LLM 透传  POST http://127.0.0.1:5177/api/proxy
        （带 X-Target-Url 头 → 转发到远端 /chat/completions，解决浏览器 CORS）
     3) 探活      GET  http://127.0.0.1:5177/api/ping
   密钥只走内存/本机 localStorage，本服务不落盘、不上报任何遥测。
   ══════════════════════════════════════════════════════════════════════ */
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/* 上游请求：优先 undici（可走系统代理）。未装 undici 就用 Node 自带 fetch。
   装法（可选）：npm i undici  —— 或者直接把系统代理交给 TUN（Clash TUN / v2rayN 系统代理）。 */
let uFetch = globalThis.fetch, proxyNote = '内置 fetch（不经 HTTP_PROXY，建议用 TUN/系统级代理）';
const SYS_PROXY = process.env.HTTPS_PROXY || process.env.https_proxy
  || process.env.HTTP_PROXY || process.env.http_proxy || '';
try {
  const { ProxyAgent, setGlobalDispatcher, fetch: f } = await import('undici');
  uFetch = f;
  if (SYS_PROXY){ setGlobalDispatcher(new ProxyAgent(SYS_PROXY)); proxyNote = 'undici 经由 ' + SYS_PROXY; }
  else proxyNote = 'undici（未设 HTTP_PROXY，直连）';
} catch (e) { /* 没装 undici，保持全局 fetch */ }

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const HOST = process.env.SHJING_HOST || '127.0.0.1';
const PORT = Number(process.env.SHJING_PORT || 5177);

const MIME = {
  '.html':'text/html;charset=utf-8', '.js':'text/javascript;charset=utf-8',
  '.mjs':'text/javascript;charset=utf-8', '.css':'text/css;charset=utf-8',
  '.json':'application/json;charset=utf-8', '.svg':'image/svg+xml',
  '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg',
  '.gif':'image/gif', '.webp':'image/webp', '.woff2':'font/woff2',
  '.txt':'text/plain;charset=utf-8', '.ico':'image/x-icon'
};

function json(res, code, obj){
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type':'application/json;charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Access-Control-Allow-Origin':'*'
  });
  res.end(body);
}

async function readBody(req, limit = 8 * 1024 * 1024){
  const chunks = []; let size = 0;
  for await (const c of req){
    size += c.length;
    if (size > limit) throw new Error('请求体过大（>8MB）。请节选原文。');
    chunks.push(c);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function safeStaticPath(urlPath){
  let clean;
  try { clean = decodeURIComponent(urlPath.split('?')[0].split('#')[0]); }
  catch (e) { return null; }
  // 统一分隔符，再判越界（Windows 下 normalize 会产出反斜杠）
  const rel = normalize(clean).replace(/^([/\\])+/, '').replace(/[\\/]+/g, '/');
  if (rel.split('/').some(seg => seg === '..')) return null;
  const abs = resolve(join(ROOT, rel === '' ? 'index.html' : rel)).replace(/[\\/]+/g, '/');
  const rootNorm = resolve(ROOT).replace(/[\\/]+/g, '/');
  if (abs.toLowerCase() !== rootNorm.toLowerCase()
      && !abs.toLowerCase().startsWith(rootNorm.toLowerCase() + '/')) return null;
  return abs;
}

async function serveStatic(req, res, urlPath){
  let abs = safeStaticPath(urlPath);
  if (!abs) return json(res, 403, { error:'越界路径被拒绝' });
  try {
    let st = await stat(abs);
    if (st.isDirectory()) abs = join(abs, 'index.html');
    const buf = await readFile(abs);
    res.writeHead(200, {
      'Content-Type': MIME[extname(abs).toLowerCase()] || 'application/octet-stream',
      'Content-Length': buf.length,
      'Cache-Control': 'no-cache'
    });
    res.end(buf);
  } catch (e) {
    res.writeHead(404, { 'Content-Type':'text/html;charset=utf-8' });
    res.end(`<!doctype html><meta charset=utf-8><title>404</title>
<body style="font:16px/2 serif;padding:60px;background:#f4efe4;color:#241f19">
<h1 style="letter-spacing:.2em">镜 · 404</h1><p>此处无影。<a href="/">回到撰文台</a></p></body>`);
  }
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || '*';
  const cors = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Target-Url',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Max-Age': '86400'
  };
  if (req.method === 'OPTIONS'){ res.writeHead(204, cors); return res.end(); }

  const u = new URL(req.url, `http://${HOST}:${PORT}`);

  if (u.pathname === '/api/ping')
    return json(res, 200, { ok:true, name:'诗镜本机代理', version:'1.0.0', node:process.version });

  if (u.pathname === '/api/proxy'){
    if (req.method !== 'POST') return json(res, 405, { error:'请用 POST 调用 /api/proxy' });
    const target = req.headers['x-target-url'] || u.searchParams.get('target');
    if (!target) return json(res, 400, { error:'缺少 X-Target-Url 头' });
    let tu;
    try {
      tu = new URL(target);
      if (!/^https?:$/.test(tu.protocol)) throw new Error('协议不合法');
    } catch (e) { return json(res, 400, { error:'X-Target-Url 不合法：' + e.message }); }

    const hdrs = { 'Content-Type':'application/json' };
    if (req.headers.authorization) hdrs.Authorization = req.headers.authorization;

    const t0 = Date.now();
    let upstream;
    try {
      const body = await readBody(req);
      upstream = await uFetch(tu.href, {
        method:'POST', headers:hdrs, body,
        headersTimeout: 240000, bodyTimeout: 300000
      });
    } catch (e) {
      const code = e.cause?.code || e.code || '';
      const hints = {
        UND_ERR_CONNECT_TIMEOUT: '连接超时。多半是直连被墙 —— 本服务会读取系统代理（HTTPS_PROXY），请确认代理/加速器开着，或把 baseUrl 换成国内可直连的端点。',
        ENOTFOUND: '域名解析失败：检查 baseUrl 拼写，或换 DNS / 开代理。',
        ECONNREFUSED: '对方拒连：baseUrl 端口或路径不对。',
        UND_ERR_SOCKET: 'socket 被重置（网络拦截常见）。请用国内可直连端点，或系统级 TUN 代理。',
        UND_ERR_HEADERS_TIMEOUT: '上游 240s 未回头。模型太长或太忙，稍后重试或换更快的模型。'
      };
      const msg = `转发失败：${code || e.message}`;
      console.error('[proxy] ERR', tu.href, msg);
      return json(res, 502, { error: msg, hint: hints[code] || e.message, code: 'UPSTREAM_FAIL' });
    }
    const ms = Date.now() - t0;
    console.log(`[proxy] ${upstream.status} ${ms}ms → ${tu.host}${tu.pathname}`);
    res.writeHead(upstream.status, {
      ...cors,
      'Content-Type': upstream.headers.get('content-type') || 'application/json',
      'X-Upstream-Ms': String(ms)
    });
    try {
      for await (const chunk of upstream.body) res.write(chunk);
    } catch (e) { /* 客户端断开 */ }
    res.end();
    return;
  }

  return serveStatic(req, res, u.pathname);
});

server.listen(PORT, HOST, () => {
  console.log(`\n  诗镜 · 已在 http://${HOST}:${PORT}/ 开门
  · 静态站根目录：${ROOT}
  · 透传端点：POST http://${HOST}:${PORT}/api/proxy  （页面设置里「经由本机代理」保持勾选即可）
  · 密钥仅在你本机（localStorage），此服务不写盘、不记录。
  · Ctrl+C 关门。\n`);
});
process.on('SIGINT', () => { console.log('\n镜已收。'); server.close(() => process.exit(0)); });
