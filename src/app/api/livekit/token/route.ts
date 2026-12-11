import { createClient } from "@supabase/supabase-js";
import { AccessToken } from "livekit-server-sdk";
export async function POST(req: Request) {
  const auth = req.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) return new Response(null, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (
    !url ||
    !key ||
    !process.env.LIVEKIT_API_SECRET ||
    !process.env.LIVEKIT_API_KEY ||
    !process.env.NEXT_PUBLIC_LIVEKIT_URL
  )
    return new Response(null, { status: 503 });
  const db = createClient(url, key, {
    global: { headers: { Authorization: auth } },
  });
  const {
    data: { user },
  } = await db.auth.getUser(auth.slice(7));
  if (!user) return new Response(null, { status: 401 });
  const { workspaceId, id, kind } = await req.json();
  const member = await db
    .from("workspace_members")
    .select("status")
    .eq("workspace_id", workspaceId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (member.data?.status !== "active")
    return new Response(null, { status: 403 });
  if (kind === "zone") {
    const zone = await db
      .from("office_zones")
      .select("type")
      .eq("id", id)
      .eq("workspace_id", workspaceId)
      .maybeSingle();
    if (
      !["private_office", "conference_room"].includes(zone.data?.type) ||
      !(await db.rpc("zone_access", { w: workspaceId, z: id })).data
    )
      return new Response(null, { status: 403 });
  } else if (
    kind !== "huddle" ||
    !(
      await db
        .from("huddle_members")
        .select("user_id")
        .eq("workspace_id", workspaceId)
        .eq("huddle_id", id)
        .eq("user_id", user.id)
        .maybeSingle()
    ).data
  )
    return new Response(null, { status: 403 });
  const token = new AccessToken(
    process.env.LIVEKIT_API_KEY,
    process.env.LIVEKIT_API_SECRET,
    { identity: user.id, ttl: "3m" },
  );
  token.addGrant({
    roomJoin: true,
    room: "ws_" + workspaceId + "_" + kind + "_" + id,
  });
  return Response.json(
    { token: await token.toJwt(), url: process.env.NEXT_PUBLIC_LIVEKIT_URL },
    { headers: { "Cache-Control": "no-store" } },
  );
}
