import http from "node:http";
import { Readable } from "node:stream";

const GD = "https://www.boomlings.com/database/";
const PAGES = new Set(["getGJLevels21.php", "downloadGJLevel22.php", "getGJSongInfo.php", "getGJDailyLevel.php"]);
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

async function gd(req, res, page) {
  if (req.method !== "POST") return send(res, 405, "not allowed");
  if (!PAGES.has(page)) return send(res, 403, "not allowed");
  const r = await fetch(GD + page, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "" },
    body: await readBody(req),
    signal: AbortSignal.timeout(15000),
  });
  const text = await r.text();
  if (/^\s*</.test(text)) return send(res, 502, "blocked by the GD server");
  send(res, r.status, text);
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
