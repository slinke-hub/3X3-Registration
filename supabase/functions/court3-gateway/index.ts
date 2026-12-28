// Only this server-side function can invoke the registration RPC.
const url = Deno.env.get("SUPABASE_URL")!;
const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const expected = new Set([
  "invalid",
  "denied",
  "badInvite",
  "conflict",
  "locked",
  "expiredClock",
  "rosterError",
  "closedEvent",
  "duplicate",
  "alreadyExists",
  "matchError",
  "ageError",
]);
const storage = url + "/storage/v1";
async function mediaRequest(path: string, body: object, method = "POST") {
  const response = await fetch(storage + path, {
    method,
    headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw Error("Media request failed");
  return response.json();
}
async function wallMedia(data: Record<string, any>) {
  // Every key comes from the authorized SQL result, never from the caller.
  if (data.uploads)
    data.uploads = await Promise.all(
      data.uploads.map(async (path: string) => {
        const signed = await mediaRequest("/object/upload/sign/court3-news/" + path, {});
        return { path, url: storage + signed.url };
      }),
    );
  const assets = (data.posts || []).flatMap((post: any) => post.media);
  if (assets.length) {
    try {
      const rows = await mediaRequest("/object/sign/court3-news", {
        paths: assets.map((item: any) => item.path),
        expiresIn: 3600,
      });
      const urls = new Map(rows.map((r: any) => [r.path, r.signedURL]));
      for (const asset of assets) if (urls.get(asset.path)) asset.url = storage + urls.get(asset.path);
    } catch {
      console.error("News media temporarily unavailable");
    }
  }
  if (data.cleanup?.length) {
    try {
      await mediaRequest("/object/court3-news", { prefixes: data.cleanup }, "DELETE");
    } catch {
      console.error("News media cleanup deferred");
    }
  }
  delete data.cleanup;
}
Deno.serve(async (request) => {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  try {
    const body = await request.text();
    if (body.length > 12000) return Response.json({ error: "invalid" });
    const { op, p, session_id } = JSON.parse(body);
    if (
      typeof op !== "string" ||
      typeof session_id !== "string" ||
      !p ||
      typeof p !== "object" ||
      Array.isArray(p)
    )
      return Response.json({ error: "invalid" });
    // Group authentication attempts by account, independent of proxy IP.
    const client_id =
      op === "login"
        ? String(p.login).trim().toLowerCase()
        : op === "activate"
          ? String(p.token)
          : String(p.event);
    const result = await fetch(url + "/rest/v1/rpc/court3_action", {
      method: "POST",
      headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({ op, p, session_id, client_id }),
    });
    const data = await result.json();
    if (!result.ok) {
      if (expected.has(data.message)) return Response.json({ error: data.message });
      if (data.code?.startsWith("22") || data.code?.startsWith("23"))
        return Response.json({ error: "invalid" });
      console.error("Registration RPC failed", data.code);
      return Response.json({ error: "network" });
    }
    if (!data.error && ["wall", "prepareMedia", "deletePost"].includes(op)) await wallMedia(data);
    const feed = data.dashboard?.feed ?? data.feed;
    if (feed?.posts) await wallMedia(feed);
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "network" });
  }
});
