"use client";
import {sound} from "./ui/pixel";
import { useState, useEffect } from "react";
import { blueprint } from "../lib/blueprint";
import { db } from "../lib/session";
import { get, set, notice, useGameStore } from "../store/useGameStore";
import { Social } from "./Social";
import { WorkspaceChat } from "./WorkspaceChat";
import { Dock } from "./call/Dock";
export function Session() {
  const [names,setNames]=useState<Record<string,string>>({});
  const [settings, settingsSet] = useState({
    name: "Common Floor",
    require_approval: true,
  });
  const [revision, V] = useState(0),
    [reload, J] = useState(0);
  const [ws, W] = useState(get().workspaceId),
    [user, U] = useState(""),
    [active, A] = useState(false),
    [members, M] = useState<any[]>([]),
    [invite, I] = useState(""),
    [error, E] = useState("");
  const zone = useGameStore((s) => s.zone),
    modal = useGameStore((s) => s.modal),
    huddle = useGameStore((s) => s.huddle);
  useEffect(() => {
    if (!db) return;
    const sub = db.auth.onAuthStateChange((_, session) =>
      U(session?.user.id || ""),
    );
    return () => sub.data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!db || !ws || !user) return;
    let alive = true;
    async function refresh() {
      const { data } = await db!
        .from("workspace_members")
        .select("*")
        .eq("workspace_id", ws);
      if (!alive) return;
      M(data || []);
      set({ members: data || [] });
      const m = data?.find((m) => m.user_id === user);
      A(m?.status === "active");
      if (m?.status === "active") {
        const roster=await db!.rpc("team_names",{w:ws});if(alive&&roster.data)setNames(Object.fromEntries(roster.data.map((p:{user_id:string,display_name:string})=>[p.user_id,p.display_name])));
        const { data: w } = await db!
          .from("workspaces")
          .select("invite_code,name,require_approval")
          .eq("id", ws)
          .single();
        if (alive && w) settingsSet(w);
        if (alive && w) I(location.origin + "/?invite=" + w.invite_code);
      }
    }
    refresh();
    const t = setInterval(refresh, 4000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [ws, user]);
  useEffect(() => {
    if (!active || !db) return;
    let alive = true;
    set({ online: true, currentUser: user, unlock: false, admin: false });
    void db
      .from("user_entitlements")
      .select("asset_id")
      .eq("user_id", user)
      .then((r) => {
        if (alive) set({ entitlements: r.data?.map((i) => i.asset_id) || [] });
      });
    const saveStyle = useGameStore.subscribe((v, old) => {
      if (
        v.avatar !== old.avatar ||
        v.theme !== old.theme ||
        v.skin !== old.skin
      )
        void db!
          .rpc("set_style", {
            w: ws,
            avatar: v.avatar,
            theme: v.theme,
            skin: v.skin,
          })
          .then((r) => {
            if (r.error) notice(r.error.message);
          });
    });
    const focus = (e: Event) =>
      void db!.rpc("focus_session", {
        w: ws,
        action: (e as CustomEvent).detail,
      });
    window.addEventListener("focus-session", focus);
    const channel = db.channel("office:" + ws, { config: { private: true } });
    const peers = new Map<string, number>();
    channel.on("broadcast", { event: "layout" }, () => void load());
    channel
      .on("broadcast", { event: "move" }, ({ payload }) => {
        if (
          typeof payload.user === "string" &&
          Number.isFinite(payload.x) &&
          Number.isFinite(payload.y)
        ) {
          peers.set(payload.user, Date.now());
          window.dispatchEvent(
            new CustomEvent("office-peer", { detail: payload }),
          );
        }
      })
      .on("broadcast", { event: "hello" }, () => {
        const { position: p, avatar } = get();
        void channel.send({
          type: "broadcast",
          event: "move",
          payload: { user, avatar, x: p.x * 32, y: p.y * 32, frame: 0 },
        });
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void channel.send({ type: "broadcast", event: "hello", payload: {} });
          const { position: p, avatar } = get();
          void channel.send({
            type: "broadcast",
            event: "move",
            payload: { user, avatar, x: p.x * 32, y: p.y * 32, frame: 0 },
          });
        }
      });
    const send = (e: Event) => {
      if (channel.state === "joined")
        void channel.send({
          type: "broadcast",
          event: "move",
          payload: { ...(e as CustomEvent).detail, user, avatar: get().avatar },
        });
    };
    window.addEventListener("office-step", send);
    async function load() {
      const [zones, tiles, items] = await Promise.all(
        ["office_zones", "office_tiles", "placed_items"].map((t) =>
          db!.from(t).select("*").eq("workspace_id", ws),
        ),
      );
      if (!alive) return;
      const wr = await db!
        .from("workspaces")
        .select("layout_revision,grid_width,grid_height")
        .eq("id", ws)
        .single();
      if (!alive || !wr.data) return;
      V(wr.data.layout_revision);
      if (zones.data?.length) {
        const cur = get().layout;
        set({
          layout: {
            ...cur,
            grid_width: wr.data.grid_width,
            grid_height: wr.data.grid_height,
            zones: zones.data as typeof cur.zones,
            items: [...(tiles.data || []), ...(items.data || [])].filter(
              (i) => get().assets[i.asset_id],
            ),
          },
        });
      }
    }
    async function edit(e: Event) {
      const d = (e as CustomEvent).detail;
      const r = d.a
        ? await db!.rpc("place_personal", { w: ws, ...d })
        : await db!.rpc("remove_personal", { w: ws, item: d.remove });
      if (r.error) {
        notice(r.error.message);
        return;
      }
      await load();
      await channel.send({ type: "broadcast", event: "layout", payload: {} });
      sound(d.a?"item_place":"item_remove");
    }
    const sync = () =>
      void channel.send({ type: "broadcast", event: "layout", payload: {} });
    window.addEventListener("personal-edit", edit);
    window.addEventListener("blueprint-saved", sync);
    const member = get().members.find((m) => m.user_id === user);
    if (member?.avatar_config?.length === 5)
      set({ avatar: member.avatar_config, skin: member.card_skin_id });
    load();
    return () => {
      window.removeEventListener("focus-session", focus);
      saveStyle();
      window.removeEventListener("personal-edit", edit);
      window.removeEventListener("blueprint-saved", sync);
      alive = false;
      window.removeEventListener("office-step", send);
      void db!.removeChannel(channel);
    };
  }, [active, ws, user, reload]);
  async function saveOffice(){                    const r = await db!.rpc("save_blueprint", {
                      w: ws,
                      revision,
                      blueprint: blueprint(user),
                    });
                    notice(r.error?.message || "Blueprint saved");
                    if (!r.error) {
                      window.dispatchEvent(new Event("blueprint-saved"));
                      J((n) => n + 1);
                    } }
  useEffect(()=>{const save=()=>void saveOffice();window.addEventListener("save-office",save);return()=>window.removeEventListener("save-office",save)},[ws,user,revision])
  const z = get().layout.zones.find((z) => z.id === zone);
  const room =
    active && z && ["private_office", "conference_room"].includes(z.type)
      ? z.id
      : "";
  return (
    <>
      {active && (
        <Social
          ws={ws}
          user={user}
          admin={members.some(
            (m) => m.user_id === user && ["owner", "admin"].includes(m.role),
          )}
        />
      )}
      {active && (room || huddle) && (
        <Dock
          workspace={ws}
          id={room || huddle}
          kind={room ? "zone" : "huddle"}
        />
      )}
      {active && modal === "Workspace chat" && (
        <section className="session">
          <WorkspaceChat workspace={ws} user={user} members={members} />
        </section>
      )}
      {modal === "Workspace" && (
        <section className="session">
          {!db ? (
            <p>Multiplayer requires a configured Supabase workspace.</p>
          ) : !user ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget),
                  credentials = {
                    email: String(d.get("email")),
                    password: String(d.get("password")),
                  };
                const signup =
                  (e.nativeEvent as SubmitEvent).submitter?.textContent ===
                  "Create account";
                const res = signup
                  ? await db.auth.signUp(credentials)
                  : await db.auth.signInWithPassword(credentials);
                E(
                  res.error?.message ||
                    (signup ? "Check your email to confirm your account." : ""),
                );
              }}
            >
              <input name="email" type="email" placeholder="Email" required />
              <input
                name="password"
                type="password"
                placeholder="Password"
                required
              />
              <button>Sign in</button>
              <button>Create account</button>
            </form>
          ) : !ws ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const code = String(
                  new FormData(e.currentTarget).get("invite") || "",
                );
                const res = code
                  ? await db.rpc("join_office", { code })
                  : await db.rpc("create_office", { title: "Common Floor" });
                if (res.error) E(res.error.message);
                else W(res.data);
              }}
            >
              <input
                name="invite"
                defaultValue={
                  new URLSearchParams(location.search).get("invite") || ""
                }
                placeholder="Invite code (blank for new HQ)"
              />
              <button>Enter workspace</button>
            </form>
          ) : !active ? (
            <p>Reception · Awaiting approval</p>
          ) : (
            <>
              {members.some(
                (m) =>
                  m.user_id === user && ["owner", "admin"].includes(m.role),
              ) && (
                <button
                  onClick={async () => {
                    await saveOffice();
                  }}
                >
                  Save blueprint
                </button>
              )}
              <button onClick={() => J((n) => n + 1)}>Reload floor</button>
              <button onClick={() => set({ modal: "Workspace chat" })}>
                Open team chat
              </button>
              {members.some(
                (m) =>
                  m.user_id === user && ["owner", "admin"].includes(m.role),
              ) &&
                get().layout.zones.map((z) => (
                  <label key={z.id}>
                    {z.name}
                    <select
                      value={z.assigned_user_id || ""}
                      onChange={async (e) => {
                        const r = await db!.rpc("reassign_zone", {
                          w: ws,
                          u: e.target.value,
                          z: z.id,
                        });
                        notice(r.error?.message || "Assignment updated");
                        window.dispatchEvent(new Event("blueprint-saved"));
                        J((n) => n + 1);
                      }}
                    >
                      <option value="">Assign member</option>
                      {members
                        .filter((m) => m.status === "active")
                        .map((m) => (
                          <option key={m.user_id} value={m.user_id}>
                            {m.user_id.slice(0, 8)}
                          </option>
                        ))}
                    </select>
                    {z.type === "private_office" && (
                      <button
                        onClick={async () => {
                          const r = await db!.rpc("set_office_lock", {
                            w: ws,
                            z: z.id,
                            locked: !z.is_locked,
                          });
                          notice(r.error?.message || "Door updated");
                          J((n) => n + 1);
                        }}
                      >
                        {z.is_locked ? "Unlock" : "Lock"} door
                      </button>
                    )}
                  </label>
                ))}
              {members.some(
                (m) =>
                  m.user_id === user && ["owner", "admin"].includes(m.role),
              ) && (
                <form
                  key={settings.name + settings.require_approval}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    const r = await db!.rpc("update_office_settings", {
                      w: ws,
                      title: f.get("title"),
                      approval: true,
                    });
                    notice(r.error?.message || "Workspace settings saved");
                  }}
                >
                  <label>
                    Workspace name
                    <input
                      name="title"
                      required
                      maxLength={80}
                      defaultValue={settings.name}
                    />
                  </label>

                  <button>Save settings</button>
                </form>
              )}
              <label>
                Invite link
                <input readOnly value={invite} />
              </label>
              <label>Session code<input readOnly value={invite.split("invite=")[1]||""}/></label>
              <h3>Join requests</h3>{!members.some(m=>m.status==="pending")&&<p>No pending requests.</p>}
              {members.filter(m=>m.status==="pending").map(m=><div key={m.user_id}>{names[m.user_id]||m.user_id.slice(0,8)} {members.some(v=>v.user_id===user&&["admin","owner"].includes(v.role))&&["Approve","Decline"].map(action=><button key={action} onClick={async()=>{const result=action==="Approve"?await db!.rpc("set_member",{w:ws,u:m.user_id,r:m.role}):await db!.rpc("decline_request",{w:ws,u:m.user_id});notice(result.error?.message||(action==="Approve"?"Member approved":"Request declined"))}}>{action}</button>)}</div>)}
              <h3>Members with access</h3>
              {members.filter(m=>m.status==="active").map((m) => (
                <label key={m.user_id}>
                  {names[m.user_id]||m.user_id.slice(0,8)} · {m.status}
                  <select
                    disabled={
                      m.role === "owner" ||
                      !members.some(
                        (v) =>
                          v.user_id === user &&
                          ["owner", "admin"].includes(v.role),
                      )
                    }
                    value={m.status === "pending" ? "pending" : m.role}
                    onChange={async (e) => {
                      const { error } = await db.rpc("set_member", {
                        w: ws,
                        u: m.user_id,
                        r: e.target.value,
                      });
                      notice(error?.message || "Membership updated");
                    }}
                  >
                    {[
                      "pending",
                      "intern",
                      "member",
                      "lead",
                      "manager",
                      "exec",
                      "admin",
                      "owner",
                    ].map((r) => (
                      <option
                        key={r}
                        disabled={["pending", "owner"].includes(r)}
                      >
                        {r}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </>
          )}
          {error && <p>{error}</p>}
        </section>
      )}
    </>
  );
}
