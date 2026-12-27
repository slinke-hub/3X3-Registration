// Same-origin boundary. The browser only receives an HttpOnly session cookie.
const gateway =
  process.env.COURT_GATEWAY || "https://pxvyjhrpuhuletlijgkg.supabase.co/functions/v1/court3-gateway";

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const respond = (status, data) => {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(data));
  };
  if (
    req.method !== "POST" ||
    req.headers["x-court"] !== "1" ||
    !req.headers["content-type"]?.startsWith("application/json") ||
    (req.headers.origin &&
      ![`https://${req.headers.host}`, `http://${req.headers.host}`].includes(req.headers.origin))
  )
    return respond(403, { error: "denied" });
  const { op, p } = req.body || {};
  if (
    typeof op !== "string" ||
    !p ||
    Array.isArray(p) ||
    typeof p !== "object" ||
    JSON.stringify(p).length > 10000
  )
    return respond(400, { error: "invalid" });
  const session_id =
    /(?:^|;\s*)__Host-court3=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || "")?.[1] || "";
  // A signed-out visit to the landing page needs no database round trip.
  if (op === "dashboard" && !session_id) return respond(200, { error: "signIn" });
  try {
    const upstream = await fetch(gateway, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ op, p, session_id }),
      signal: AbortSignal.timeout(14000),
    });
    if (!upstream.ok) throw Error("gateway");
    const result = await upstream.json();
    const token = result.session;
    delete result.session;
    if (token || op === "logout")
      res.setHeader(
        "Set-Cookie",
        `__Host-court3=${token || ""}; Path=/; Max-Age=${token ? 43200 : 0}; Secure; SameSite=Lax; HttpOnly`,
      );
    return respond(result.error ? 400 : 200, result);
  } catch {
    return respond(503, { error: "network" });
  }
};
