import http from "node:http";
import { Readable } from "node:stream";

const GD = "https://www.boomlings.com/database/";
const PAGES = {
  "getGJLevels21.php": 300,
  "downloadGJLevel22.php": 86400,
  "getGJSongInfo.php": 604800,
  "getGJDailyLevel.php": 1800,
};
const CACHE_LIMIT = 150 * 1024 * 1024;
const cache = new Map();
const pending = new Map();
let cacheBytes = 0;
let blockedUntil = 0;
const SONG_HOSTS = [/(^|\.)ngfiles\.com$/, /(^|\.)newgrounds\.com$/, /^geometrydashfiles\.b-cdn\.net$/, /^geometrydashcontent\.b-cdn\.net$/];
const REDIRECT_HOSTS = [/(^|\.)ngfiles\.com$/, /(^|\.)newgrounds\.com$/, /^geometrydashcontent\.b-cdn\.net$/];
const AUDIO_WORKERS = [
  "https://gd-proxy.webdashers.workers.dev",
  "https://gd-proxy-v2.theblehlollipop.workers.dev",
  "https://webdashers.tungfallback.workers.dev",
];
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Range",
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { ...CORS, "Content-Type": "text/plain", ...headers });
  res.end(body);
}

async function readBody(req) {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 2000) break;
  }
  return body.slice(0, 2000);
}

function ttlFor(page, body) {
  if (/levelID=-\d|type=2[123]/.test(body)) return Math.min(PAGES[page], 1800);
  return PAGES[page];
}

function remember(key, text, ttl) {
  const old = cache.get(key);
  if (old) {
    cacheBytes -= old.text.length;
    cache.delete(key);
  }
  cache.set(key, { text, expires: Date.now() + ttl * 1000 });
  cacheBytes += text.length;
  for (const [k, v] of cache) {
    if (cacheBytes <= CACHE_LIMIT) break;
    cacheBytes -= v.text.length;
    cache.delete(k);
  }
}

async function askGd(page, body) {
  if (Date.now() < blockedUntil) return { status: 429, text: "error code: 1015" };
  const r = await fetch(GD + page, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "" },
    body,
    signal: AbortSignal.timeout(15000),
  });
  const text = await r.text();
  if (r.status === 429 || /^error code: 10(15|05|06)/.test(text)) blockedUntil = Date.now() + 30000;
  return { status: r.status, text };
}

async function gd(req, res, page) {
  if (req.method !== "POST") return send(res, 405, "not allowed");
  if (!PAGES[page]) return send(res, 403, "not allowed");
  const body = await readBody(req);
  const key = page + "?" + body.replace(/(^|&)secret=[^&]*/, "");
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return send(res, 200, hit.text, { "X-Proxy-Cache": "HIT" });
  let job = pending.get(key);
  if (!job) {
    job = askGd(page, body).finally(() => pending.delete(key));
    pending.set(key, job);
  }
  let result;
  try {
    result = await job;
  } catch (e) {
    result = { status: 502, text: "proxy error" };
  }
  const good = result.status === 200 && !/^\s*</.test(result.text) && !/^error code/.test(result.text);
  if (good) {
    if (result.text !== "-1") remember(key, result.text, ttlFor(page, body));
    return send(res, 200, result.text, { "X-Proxy-Cache": "MISS" });
  }
  if (hit) return send(res, 200, hit.text, { "X-Proxy-Cache": "STALE" });
  if (/^\s*</.test(result.text)) return send(res, 502, "blocked by the GD server");
  send(res, result.status === 200 ? 502 : result.status, result.text);
}

async function workingWorker(songUrl) {
  const order = AUDIO_WORKERS.map((w) => [Math.random(), w]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
  for (const worker of order) {
    const target = `${worker}/audio-proxy?url=${encodeURIComponent(songUrl)}`;
    try {
      const r = await fetch(target, { headers: { Range: "bytes=0-0" }, signal: AbortSignal.timeout(4000) });
      r.body?.cancel();
      if (r.ok && (r.headers.get("Content-Type") || "").startsWith("audio")) return target;
    } catch (e) {}
  }
  return null;
}

async function audio(req, res, params) {
  let u;
  try {
    u = new URL(params.get("url") || "");
  } catch (e) {
    return send(res, 400, "bad url");
  }
  if (u.protocol !== "https:" || !SONG_HOSTS.some((h) => h.test(u.hostname))) return send(res, 403, "not allowed");
  if (REDIRECT_HOSTS.some((h) => h.test(u.hostname))) {
    const target = await workingWorker(u.href);
    if (target) return send(res, 302, "", { Location: target, "Cache-Control": "no-store" });
  }
  const range = req.headers.range;
  const r = await fetch(u, range ? { headers: { Range: range } } : {});
  if (!r.ok || !r.body) return send(res, r.status || 502, "song not found");
  const headers = {
    ...CORS,
    "Content-Type": r.headers.get("Content-Type") || "audio/mpeg",
    "Cache-Control": "public, max-age=2592000",
  };
  for (const h of ["Content-Length", "Content-Range", "Accept-Ranges"]) {
    if (r.headers.get(h)) headers[h] = r.headers.get(h);
  }
  res.writeHead(r.status, headers);
  Readable.fromWeb(r.body).pipe(res);
}

http
  .createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      if (req.method === "OPTIONS") return send(res, 204, "");
      if (url.pathname === "/") return send(res, 200, "ok");
      if (url.pathname === "/audio-proxy") return await audio(req, res, url.searchParams);
      if (url.pathname === "/relay") return await gd(req, res, url.searchParams.get("page") || "");
      const m = url.pathname.match(/^\/([A-Za-z0-9]+\.php)$/);
      if (m) return await gd(req, res, m[1]);
      send(res, 404, "not found");
    } catch (e) {
      if (!res.headersSent) send(res, 502, "proxy error");
      else res.destroy();
    }
  })
  .listen(process.env.PORT || 10000);
