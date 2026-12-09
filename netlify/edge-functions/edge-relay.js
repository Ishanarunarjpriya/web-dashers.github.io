const GD = "https://www.boomlings.com/database/";
const KEY_HASH = "cfa0c1437266d870ffdac8c0053b14765bd66225fdbdbe93d5fa803066b3049d";
const PAGES = new Set(["getGJLevels21.php", "downloadGJLevel22.php", "getGJSongInfo.php", "getGJDailyLevel.php"]);
const ORIGINS = new Set(["https://ishanarunarjpriya.github.io", "https://web-dashers.github.io", "http://localhost:8767", "http://localhost:8768"]);

const reply = (body, status, extra = {}) => new Response(body, { status, headers: { "Content-Type": "text/plain", ...extra } });

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export default async (req) => {
  const origin = req.headers.get("origin") || "";
  const cors = ORIGINS.has(origin) ? { "Access-Control-Allow-Origin": origin, "Vary": "Origin" } : {};
  if (req.method === "OPTIONS" && cors["Access-Control-Allow-Origin"]) {
    return new Response(null, { status: 204, headers: { ...cors, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" } });
  }
  const keyed = (await sha256(req.headers.get("x-relay-key") || "")) === KEY_HASH;
  if (!keyed && !cors["Access-Control-Allow-Origin"]) return reply("forbidden", 403);
  if (req.method !== "POST") return reply("not allowed", 405, cors);
  const page = new URL(req.url).searchParams.get("page") || "";
  if (!PAGES.has(page)) return reply("not allowed", 403, cors);
  const body = (await req.text()).slice(0, 2000);
  try {
    const r = await fetch(GD + page, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "" },
      body,
    });
    const text = await r.text();
    if (!r.ok || /^\s*</.test(text) || /^error code:/.test(text)) return reply(text.slice(0, 200), 502, cors);
    return reply(text, 200, cors);
  } catch (e) {
    return reply("upstream failed", 502, cors);
  }
};

export const config = { path: "/edge-relay" };
