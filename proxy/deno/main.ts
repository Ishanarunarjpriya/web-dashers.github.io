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

function send(status: number, body: string | null, headers: Record<string, string> = {}) {
  return new Response(body, { status, headers: { ...CORS, "Content-Type": "text/plain", ...headers } });
}

async function gd(req: Request, page: string) {
  if (req.method !== "POST") return send(405, "not allowed");
  if (!PAGES.has(page)) return send(403, "not allowed");
  const r = await fetch(GD + page, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "" },
    body: (await req.text()).slice(0, 2000),
    signal: AbortSignal.timeout(15000),
  });
  const text = await r.text();
  if (/^\s*</.test(text)) return send(502, "blocked by the GD server");
  return send(r.status, text);
}

async function workingWorker(songUrl: string) {
  const order = AUDIO_WORKERS.map((w) => [Math.random(), w] as const).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
  for (const worker of order) {
    const target = `${worker}/audio-proxy?url=${encodeURIComponent(songUrl)}`;
    try {
      const r = await fetch(target, { headers: { Range: "bytes=0-0" }, signal: AbortSignal.timeout(4000) });
      await r.body?.cancel();
      if (r.ok && (r.headers.get("Content-Type") || "").startsWith("audio")) return target;
    } catch (_) {}
  }
  return null;
}

async function audio(req: Request, params: URLSearchParams) {
  let u: URL;
  try {
    u = new URL(params.get("url") || "");
  } catch (_) {
    return send(400, "bad url");
  }
  if (u.protocol !== "https:" || !SONG_HOSTS.some((h) => h.test(u.hostname))) return send(403, "not allowed");
  if (REDIRECT_HOSTS.some((h) => h.test(u.hostname))) {
    const target = await workingWorker(u.href);
    if (target) return send(302, null, { Location: target, "Cache-Control": "no-store" });
  }
  const range = req.headers.get("Range");
  const r = await fetch(u, range ? { headers: { Range: range } } : {});
  if (!r.ok || !r.body) return send(r.status || 502, "song not found");
  const headers: Record<string, string> = {
    ...CORS,
    "Content-Type": r.headers.get("Content-Type") || "audio/mpeg",
    "Cache-Control": "public, max-age=2592000",
  };
  for (const h of ["Content-Length", "Content-Range", "Accept-Ranges"]) {
    const v = r.headers.get(h);
    if (v) headers[h] = v;
  }
  return new Response(r.body, { status: r.status, headers });
}

Deno.serve(async (req) => {
  try {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return send(204, null);
    if (url.pathname === "/") return send(200, "ok");
    if (url.pathname === "/audio-proxy") return await audio(req, url.searchParams);
    if (url.pathname === "/relay") return await gd(req, url.searchParams.get("page") || "");
    const m = url.pathname.match(/^\/([A-Za-z0-9]+\.php)$/);
    if (m) return await gd(req, m[1]);
    return send(404, "not found");
  } catch (_) {
    return send(502, "proxy error");
  }
});
