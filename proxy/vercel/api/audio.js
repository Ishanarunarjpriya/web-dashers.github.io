const SONG_HOSTS = [/(^|\.)ngfiles\.com$/, /(^|\.)newgrounds\.com$/, /^geometrydashfiles\.b-cdn\.net$/, /^geometrydashcontent\.b-cdn\.net$/];
const REDIRECT_HOSTS = [/(^|\.)ngfiles\.com$/, /(^|\.)newgrounds\.com$/, /^geometrydashcontent\.b-cdn\.net$/];
const AUDIO_WORKERS = [
  "https://gd-proxy.webdashers.workers.dev",
  "https://gd-proxy-v2.theblehlollipop.workers.dev",
  "https://webdashers.tungfallback.workers.dev",
];
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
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

export async function GET(request) {
  let u;
  try {
    u = new URL(new URL(request.url).searchParams.get("url") || "");
  } catch (e) {
    return new Response("bad url", { status: 400, headers: CORS });
  }
  if (u.protocol !== "https:" || !SONG_HOSTS.some((h) => h.test(u.hostname))) {
    return new Response("not allowed", { status: 403, headers: CORS });
  }
  if (REDIRECT_HOSTS.some((h) => h.test(u.hostname))) {
    const target = await workingWorker(u.href);
    if (target) return new Response(null, { status: 302, headers: { ...CORS, Location: target, "Cache-Control": "no-store" } });
  }
  const r = await fetch(u);
  if (!r.ok) return new Response("song not found", { status: r.status, headers: CORS });
  return new Response(r.body, {
    status: 200,
    headers: {
      ...CORS,
      "Content-Type": r.headers.get("Content-Type") || "audio/mpeg",
      "Cache-Control": "public, max-age=2592000",
      "CDN-Cache-Control": "public, max-age=2592000",
    },
  });
}
