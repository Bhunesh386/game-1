"use client";
import { useEffect, useState, useRef } from "react";
import { db } from "../lib/session";
import { get, set, on, notice, useGameStore } from "../store/useGameStore";
import { within } from "../lib/game";
export function Social({
  ws,
  user,
  admin,
}: {
  ws: string;
  user: string;
  admin: boolean;
}) {
  const [peer, P] = useState(""),
    [incoming, I] = useState<any>(null),
    [knock, K] = useState<any>(null),
    [kudos, Q] = useState(false),
    [admitted, A] = useState(""),
    [dots, S] = useState<{ x: number; y: number }[]>([]);
  const peers = useRef(new Map<string, { x: number; y: number; t: number }>()),
    anchor = useRef({ x: 0, y: 0 }),
    chan = useRef<ReturnType<NonNullable<typeof db>["channel"]> | null>(null);
  const { position, zone, modal, huddle, layout, nearby } = useGameStore();
  function send(event: string, payload: object) {
    void chan.current?.send({ type: "broadcast", event, payload });
  }
  useEffect(() => {
    const c = db!.channel("social:" + ws, { config: { private: true } });
    chan.current = c;
    c.on("broadcast", { event: "knock" }, ({ payload }) => {
      const z = get().layout.zones.find((z) => z.id === payload.zone);
      if (z && (z.assigned_user_id === user || admin)) K(payload);
    });
    c.on("broadcast", { event: "reply" }, ({ payload }) => {
      if (payload.to === user) {
        notice(payload.text);
        if (payload.zone) A(payload.zone);
      }
    });
    c.on("broadcast", { event: "invite" }, ({ payload }) => {
      if (payload.to === user) I(payload);
    });
    c.on("broadcast", { event: "accepted" }, ({ payload }) => {
      if (payload.to === user) {
        anchor.current = get().position;
        set({ huddle: payload.id });
      }
    });
    c.on("broadcast", { event: "kudos" }, ({ payload }) => {
      if (payload.to === user) {
        notice("Desk kudos · " + payload.message);
        new Audio("/assets/sfx/kudos_ping.wav").play().catch(() => {});
      }
    });
    c.subscribe();
    const off = on("KNOCK_SENT", () => {
      const { nearby, layout } = get();
      if (!nearby) return;
      const z = layout.zones.find(
        (z) =>
          z.type === "private_office" &&
          nearby.x >= z.bounds.x &&
          nearby.x < z.bounds.x + z.bounds.w &&
          nearby.y >= z.bounds.y &&
          nearby.y <= z.bounds.y + z.bounds.h,
      );
      if (z) send("knock", { from: user, zone: z.id });
    });
    const remote = (e: Event) => {
      const p = (e as CustomEvent).detail;
      peers.current.set(p.user, {
        x: Math.round(p.x / 32),
        y: Math.round(p.y / 32),
        t: Date.now(),
      });
    };
    window.addEventListener("office-peer", remote);
    const t = setInterval(() => {
      const { position, layout } = get();
      P(
        [...peers.current].find(
          ([, p]) =>
            layout.zones.some(
              (z) => z.type === "desk_plot" && within(p.x, p.y, z.bounds),
            ) && Math.abs(p.x - position.x) + Math.abs(p.y - position.y) <= 2,
        )?.[0] || "",
      );
    }, 400);
    return () => {
      off();
      clearInterval(t);
      window.removeEventListener("office-peer", remote);
      void db!.removeChannel(c);
    };
  }, [ws, user, admin]);
  useEffect(() => {
    if (
      huddle &&
      Math.abs(anchor.current.x - position.x) +
        Math.abs(anchor.current.y - position.y) >
        3
    ) {
      set({ huddle: "" });
      notice("Left desk huddle · out of range");
    }
  }, [position, huddle]);
  useEffect(() => {
    if (!admitted) return;
    const z = get().layout.zones.find((z) => z.id === admitted);
    if (!z) return;
    db!.rpc("zone_access", { w: ws, z: z.id }).then(({ data }) => {
      if (data)
        set({
          layout: {
            ...get().layout,
            items: get().layout.items.map((i) =>
              i.state === "locked" &&
              i.x >= z.bounds.x &&
              i.x < z.bounds.x + z.bounds.w &&
              i.y >= z.bounds.y &&
              i.y <= z.bounds.y + z.bounds.h
                ? { ...i, state: "open" }
                : i,
            ),
          },
        });
    });
    A("");
  }, [admitted, ws]);
  const desk = layout.zones.find(
    (z) =>
      z.assigned_user_id &&
      z.assigned_user_id !== user &&
      z.assigned_user_id !== "local" &&
      position.x >= z.bounds.x - 1 &&
      position.x <= z.bounds.x + z.bounds.w &&
      position.y >= z.bounds.y - 1 &&
      position.y <= z.bounds.y + z.bounds.h,
  );
  return (
    <div className="social">
      {peer && !huddle && (
        <button
          onClick={async () => {
            const r = await db!
              .from("huddle_invites")
              .insert({ workspace_id: ws, host: user, guest: peer })
              .select("id")
              .single();
            if (r.data) send("invite", { id: r.data.id, to: peer, from: user });
            notice(r.error?.message || "Huddle invite sent");
          }}
        >
          Talk
        </button>
      )}
      {incoming && (
        <>
          <button
            onClick={async () => {
              const r = await db!.rpc("accept_huddle", { i: incoming.id });
              if (!r.error) {
                anchor.current = position;
                set({ huddle: incoming.id });
                send("accepted", { to: incoming.from, id: incoming.id });
              }
              I(null);
            }}
          >
            Join desk huddle
          </button>
          <button onClick={() => I(null)}>Dismiss</button>
        </>
      )}
      {knock && (
        <>
          <strong>Someone is at your door</strong>
          {["Let in", "Give me 5 mins!", "Ignore"].map((action, i) => (
            <button
              key={action}
              onClick={async () => {
                if (i === 0) {
                  const r = await db!.rpc("admit_player", {
                    w: ws,
                    z: knock.zone,
                    u: knock.from,
                  });
                  if (r.error) {
                    notice(r.error.message);
                    return;
                  }
                }
                if (i < 2)
                  send("reply", {
                    to: knock.from,
                    text: i === 0 ? "Come in" : action,
                    zone: i === 0 ? knock.zone : null,
                  });
                K(null);
              }}
            >
              {action}
            </button>
          ))}
        </>
      )}
      {desk && <button onClick={() => Q(!kudos)}>Desk kudos</button>}
      {desk && kudos && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const message = String(data.get("note"));
            const r = await db!.from("kudos_drops").insert({
              workspace_id: ws,
              from_user_id: user,
              to_user_id: desk.assigned_user_id,
              kudos_asset_id: data.get("icon"),
              message,
              x: position.x,
              y: position.y,
            });
            if (r.error) notice(r.error.message);
            else {
              send("kudos", { to: desk.assigned_user_id, message });
              Q(false);
            }
          }}
        >
          <select name="icon">
            {Object.values(get().assets)
              .filter((a) => a.subcategory === "kudos")
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
          </select>
          <input name="note" placeholder="Kudos note" />
          <button>Drop kudos</button>
        </form>
      )}
      {modal === "Moving Box" && (
        <button
          onClick={async () => {
            const r = await db!.rpc("unpack_box", { box: (nearby as any)?.id });
            notice(r.error?.message || "Items returned to inventory");
            set({ modal: "" });
          }}
        >
          Unpack items
        </button>
      )}
    </div>
  );
}
