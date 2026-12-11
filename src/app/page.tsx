"use client";
import { useEffect, useState } from "react";
import { Session } from "../components/Session";
import {
  PixelPanel,
  PixelButton,
  PixelTab,
  PixelSlider,
  PixelToggle,
  PixelBadge,
  sound,
} from "../components/ui/pixel";
import { OfficeMusic } from "../components/ui/pixel/OfficeMusic";
import { Whiteboard } from "../components/call/Whiteboard";
import Canvas from "../components/Canvas";
import {
  get,
  set,
  useGameStore as useStore,
  emit,
  notice,
} from "../store/useGameStore";

import {GameEntry} from "../components/GameEntry";
export default function Page(){return <GameEntry><Office/></GameEntry>}
function Office(){
  const s = useStore(),
    [query, Q] = useState(""),
    [chat, C] = useState<{ body: string; time: string;channel?:string }[]>([]),
    [draft, D] = useState(""),
    [until, U] = useState(0),
    [remaining, R] = useState(0),
    [streak, F] = useState(0);
  const [channel,setChannel]=useState("global");
  const [walking, setWalking] = useState(true);
  const [direction, turn] = useState(0);
  const allowed =
    !s.online ||
    s.members.some(
      (m) => m.user_id === s.currentUser && ["owner", "admin"].includes(m.role),
    );
  const employee = s.members.find(
    (m) => m.user_id === (s.card === "You" ? s.currentUser : s.card),
  );
  const assets = Object.values(s.assets),
    path = (id: string) => "/assets/" + s.assets[id]?.path;
  const open = (modal: string) => {
    set({ modal, tool: "" });
    Q("");
  };
  useEffect(() => {
    try {
      C(JSON.parse(localStorage.getItem("floor-chat") || "[]"));
      F(Number(localStorage.getItem("focus-streak") || 0));
    } catch {}
    return useStore.subscribe((v, old) => {
      if (
        v.online ||
        !v.ready ||
        (v.layout === old.layout &&
          v.avatar === old.avatar &&
          v.theme === old.theme &&
          v.skin === old.skin &&
          v.volume === old.volume &&
          v.music === old.music &&
          v.zoom === old.zoom &&
          v.hints === old.hints &&
          v.deskStatus === old.deskStatus)
      )
        return;
      localStorage.setItem(
        "common-floor-v2",
        JSON.stringify({
          layout: v.layout,
          avatar: v.avatar,
          theme: v.theme,
          skin: v.skin,
          volume: v.volume,
          music: v.music,
          zoom: v.zoom,
          hints: v.hints,
          deskStatus: v.deskStatus,
        }),
      );
    });
  }, []);
  useEffect(() => {
    if (!until) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      R(left);
      if (!left) {
        U(0);
        window.dispatchEvent(
          new CustomEvent("focus-session", { detail: "finish" }),
        );
        set({ status: "Online" });
        F((n) => {
          localStorage.setItem("focus-streak", String(n + 1));
          return n + 1;
        });
        notice("Focus session complete");
      }
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [until]);
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        set({ modal: get().modal || get().tool ? "" : "Help", tool: "" });
        (document.activeElement as HTMLElement)?.blur();
        return;
      }
      if (
        e.repeat ||
        get().modal ||
        document.activeElement?.matches("input,textarea,select")
      )
        return;
      if (e.key.toLowerCase() === "c")
        set({ modal: get().online ? "Workspace chat" : "Chat" });
      if (e.key.toLowerCase() === "g") set({ modal: "Emotes" });
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, []);
  const focus = () => {
    window.dispatchEvent(
      new CustomEvent("focus-session", { detail: until ? "cancel" : "start" }),
    );
    if (until) {
      U(0);
      set({ status: "Online" });
    } else {
      U(Date.now() + 1500000);
      set({ status: "Focusing" });
      emit("EMOTE", "emote_headphones");
    }
  };
  const options = (
    category: string,
    sel: string,
    change: (id: string) => void,
    empty = false,
  ) => (
    <select value={sel} onChange={(e) => change(e.target.value)}>
      {empty && <option value="">None</option>}
      {["free","paid"].map(tier=><optgroup key={tier} label={tier==='free'?'Free':'Premium'}>{assets.filter(a=>a.tier===tier&&(a.category==='characters'&&a.subcategory===category||a.id.startsWith(category))).map(a=><option key={a.id} value={a.id} disabled={tier==='paid'&&!s.unlock&&!s.entitlements.includes(a.id)}>{a.name}{tier==='paid'&&!s.unlock&&!s.entitlements.includes(a.id)?' · locked':''}</option>)}</optgroup>)}
    </select>
  );
  return (
    <div
      className="shell"
      data-theme={s.theme}
      style={{ "--frame": "url(" + path(s.theme) + ")" } as React.CSSProperties}
      onClickCapture={(e) => {
        if ((e.target as HTMLElement).closest("button,select"))
          sound("ui_confirm");
      }}
      onPointerOver={(e) => {
        const b = (e.target as HTMLElement).closest("button");
        if (b && !b.contains(e.relatedTarget as Node)) sound("ui_blip");
      }}
    >
      <Canvas />
      <OfficeMusic />
      <PixelPanel className="northwest" frame="hud_toast_9slice">
        <img
          alt={s.status}
          src={
            "/assets/ui/hud/hud_status_" +
            (s.status === "In call" ? "incall" : until ? "busy" : "online") +
            ".png"
          }
        />{" "}
        {s.layout.zones.find((z) => z.id === s.zone)?.name || "Main floor"}{" "}
        {until > 0 && (
          <PixelBadge>
            {Math.floor(remaining / 60)}:
            {String(remaining % 60).padStart(2, "0")}
          </PixelBadge>
        )}
      </PixelPanel>
      <PixelPanel className="northeast">
        <PixelButton
          onClick={() => {
            set({ card: "You" });
            open("Card");
          }}
        >
          <span className="portrait">
            {s.avatar.filter(Boolean).map((id) => (
              <i
                key={id}
                style={{ backgroundImage: "url(" + path(id) + ")" }}
              />
            ))}
          </span>
          {s.displayName} · {employee?.role || "Owner"}
        </PixelButton>
        <PixelButton onClick={() => open("Help")}>Esc</PixelButton>
      </PixelPanel>
      {!s.ready && <div className="loading">Opening office…</div>}
      {s.hints && (
        <div className="keys">WASD Move · E Interact · C Chat · G Emote</div>
      )}
      {!s.modal && (
        <PixelPanel frame="hud_call_dock_9slice" className="actions">
          {s.tool ? (
            <>
              <select
                aria-label="Placeable item"
                value={s.tool}
                onChange={(e) => set({ tool: e.target.value })}
              >
                {!s.assets[s.tool] && <option>{s.tool}</option>}
                {assets
                  .filter(
                    (a) =>
                      ["floor", "wall", "surface", "rug", "furniture"].includes(
                        a.layer,
                      ) &&
                      (s.admin || a.category !== "tiles"),
                  )
                  .map((a) => (
                    <option
                      key={a.id}
                      value={a.id}
                      disabled={
                        a.tier === "paid" &&
                        !s.unlock &&
                        !s.entitlements.includes(a.id)
                      }
                    >
                      {a.name}
                    </option>
                  ))}
              </select>
              <PixelButton onClick={() => open("Blueprint")}>
                Item palette
              </PixelButton>
              <PixelButton
                onClick={() => {
                  set({ tool: "" });
                  if(s.online&&s.admin)window.dispatchEvent(new Event("save-office"));else notice("Build mode closed");
                }}
              >
                Save / Exit
              </PixelButton>
            </>
          ) : (
            <>
              <PixelButton
                onClick={() => open(s.online ? "Workspace chat" : "Chat")}
              >
                <img src="/assets/ui/emotes/emote_speech.png" alt="" /> Chat
              </PixelButton>
              <PixelButton onClick={() => open("Emotes")}>
                <img src="/assets/ui/emotes/emote_wave.png" alt="" /> Emotes
              </PixelButton>
            </>
          )}
        </PixelPanel>
      )}
      {s.toast && (
        <div className="toast" role="status">
          {s.toast}
        </div>
      )}
      {s.modal && (
        <div
          className={
            "shade " +
            (s.modal.includes("hat")
              ? "drawer"
              : s.modal === "Blueprint"
                ? "palette"
                : "")
          }
        >
          <article
            role="dialog"
            aria-label={s.modal}
            style={{
              borderImageSource: s.assets[s.theme]
                ? "url(" + path(s.theme) + ")"
                : undefined,
            }}
          >
            <div className="dialoghead">
              <h2>{s.modal}</h2>
              {[
                "Options",
                "Avatar",
                "Profile",
                "Blueprint",
                "Workspace",
              ].includes(s.modal) && (
                <PixelButton onClick={() => open("Desk Terminal")}>
                  Terminal
                </PixelButton>
              )}
              <button onClick={() => open("")} aria-label="Close">
                ×
              </button>
            </div>
            {s.modal === "Help" ? (
              <>
                <p>
                  Walk to your desk and press [E] to open your terminal,
                  customize your avatar, change settings, or decorate.
                </p>
                <PixelButton
                  onClick={() => {
                    open("");
                    window.dispatchEvent(new Event("walk-desk"));
                  }}
                >
                  Walk to My Desk
                </PixelButton>
                <PixelButton onClick={()=>location.assign(location.pathname)}>Return to session lobby</PixelButton>
              </>
            ) : s.modal === "Desk Terminal" ? (
              <div className="terminal">
                {[
                  ["System / Options", "Options"],
                  ["Avatar Studio", "Avatar"],
                  ["Desk Decorator", "Blueprint"],
                  ["Focus & Profile", "Profile"],
                  [
                    "Team & invites",
                    "Workspace",
                  ],
                ].map(([label, m]) => (
                  <PixelTab
                    key={m}
                    onClick={() => {
                      set({ admin: false });
                      open(m);
                    }}
                  >
                    {label}
                  </PixelTab>
                ))}
                {allowed && (
                  <PixelButton
                    onClick={() => {
                      set({ admin: true });
                      open("Blueprint");
                    }}
                  >
                    Admin Blueprint
                  </PixelButton>
                )}
              </div>
            ) : s.modal === "Profile" ? (
              <>
                <p>
                  {s.status} · Focus streak {streak}
                </p>
                <PixelButton onClick={focus}>
                  {until ? "Stop focus" : "Start focus"}
                </PixelButton>
                <PixelButton
                  onClick={() => {
                    set({ card: "You" });
                    open("Card");
                  }}
                >
                  Employee card
                </PixelButton>
              </>
            ) : s.modal === "Locked office" ? (
              <>
                <p>Alex’s office is locked. Knock?</p>
                <button
                  onClick={() => {
                    emit("KNOCK", undefined);
                    open("");
                  }}
                >
                  Knock
                </button>
              </>
            ) : s.modal === "Blueprint" ? (
              <>
                {s.admin && (
                  <>
                    <label>
                      Floor size
                      <select
                        value={s.layout.grid_width}
                        onChange={(e) => {
                          const w = Number(e.target.value),
                            h = w === 22 ? 15 : w === 30 ? 20 : 26;
                          if (
                            s.layout.items.some((i) => i.x >= w || i.y >= h)
                          ) {
                            notice(
                              "Remove items outside the smaller footprint first",
                            );
                            return;
                          }
                          const items = [...s.layout.items];
                          for (let x = 0; x < w; x++)
                            for (let y = 0; y < h; y++)
                              if (
                                !items.some(
                                  (i) =>
                                    i.x === x &&
                                    i.y === y &&
                                    s.assets[i.asset_id].layer === "floor",
                                )
                              )
                                items.push({
                                  asset_id: "floor_oak_wood",
                                  x,
                                  y,
                                });
                          set({
                            layout: {
                              ...s.layout,
                              items,
                              grid_width: w,
                              grid_height: h,
                            },
                          });
                        }}
                      >
                        <option value="22">Startup Loft</option>
                        <option value="30">Mid-Size Floor</option>
                        <option value="40">Full HQ</option>
                      </select>
                    </label>
                    <div>
                      {["private_office", "conference_room", "desk_plot"].map(
                        (t) => (
                          <button
                            key={t}
                            onClick={() => {
                              set({ tool: "zone:" + t, modal: "" });
                              notice(
                                "Drag across the zone, including its doorway",
                              );
                            }}
                          >
                            {t.replace("_", " ")}
                          </button>
                        ),
                      )}
                    </div>
                  </>
                )}
                <button onClick={() => set({ tool: "remove", modal: "" })}>
                  Remove item
                </button>
                <input
                  placeholder="Search inventory"
                  value={query}
                  onChange={(e) => Q(e.target.value)}
                />
                <div className="inventory">
                  {assets
                    .filter(
                      (a) =>
                        a.layer &&
                        [
                          "floor",
                          "wall",
                          "rug",
                          "furniture",
                          "surface",
                        ].includes(a.layer) &&
                        a.name.toLowerCase().includes(query.toLowerCase()),
                    )
                    .map((a) => (
                      <button
                        key={a.id}
                        disabled={
                          a.tier === "paid" &&
                          !(s.unlock || s.entitlements.includes(a.id))
                        }
                        onClick={() => {
                          set({ tool: a.id, modal: "" });
                          notice("Click a green tile to place · Esc to finish");
                        }}
                      >
                        <span
                          style={{
                            backgroundImage: "url(" + path(a.id) + ")",
                            width: Math.min(64, a.widthTiles! * 32),
                            height: 32,
                          }}
                        />
                        {a.name}
                        {a.tier === "paid" ? " ◇" : ""}
                      </button>
                    ))}
                </div>
              </>
            ) : s.modal === "Avatar" ? (
              <>
                {process.env.NODE_ENV==="development"&&!s.online&&<PixelToggle value={s.unlock} onChange={unlock=>set({unlock})}>Simulate unlock</PixelToggle>}<div className="studio">
                  <div className={"model " + (walking ? "" : "idle")}>
                    {s.avatar.filter(Boolean).map((id) => (
                      <span
                        key={id}
                        style={{
                          backgroundImage: "url(" + path(id) + ")",
                          backgroundPositionY: -direction * 32,
                        }}
                      />
                    ))}
                  </div>
                  <PixelButton onClick={() => turn((direction + 1) % 4)}>
                    Turn ↻
                  </PixelButton>
                  <PixelToggle value={walking} onChange={setWalking}>
                    Walk preview
                  </PixelToggle>
                </div>
                {[
                  "bodies",
                  "facial_hair",
                  "outfits",
                  "hair",
                  "accessories",
                ].map((g, i) => (
                  <label key={g}>
                    {g.replace("_", " ")}
                    {options(
                      g,
                      s.avatar[i],
                      (id) =>
                        set({
                          avatar: s.avatar.map((a, j) => (i === j ? id : a)),
                        }),
                      i === 1 || i === 4,
                    )}
                  </label>
                ))}
              </>
            ) : s.modal === "Options" ? (
              <>
                <PixelSlider
                  label="SFX volume"
                  max={100}
                  value={s.volume}
                  onChange={(volume) => set({ volume })}
                />
                <PixelSlider
                  label="Music volume"
                  max={100}
                  value={s.music}
                  onChange={(music) => set({ music })}
                />
                <PixelSlider
                  label="Zoom"
                  max={4}
                  value={s.zoom}
                  onChange={(zoom) => set({ zoom })}
                />
                <PixelToggle
                  value={s.hints}
                  onChange={(hints) => set({ hints })}
                >
                  Control hints
                </PixelToggle>
                <label>
                  Desk status
                  <input
                    maxLength={60}
                    value={s.deskStatus}
                    onChange={(e) => set({ deskStatus: e.target.value })}
                  />
                </label>
                <label>
                  Dialogue theme
                  {options("dialogue_box_", s.theme, (id) =>
                    set({ theme: id }),
                  )}
                </label>
                <label>
                  Employee card
                  {options("trainer_card_", s.skin, (id) => set({ skin: id }))}
                </label>
                {process.env.NODE_ENV === "development" && !s.online && (
                  <label>
                    <input
                      type="checkbox"
                      checked={s.unlock}
                      onChange={(e) => set({ unlock: e.target.checked })}
                    />{" "}
                    Simulate unlock
                  </label>
                )}
              </>
            ) : s.modal === "Card" ? (
              <div
                className="card"
                style={{ backgroundImage: "url(" + path(s.skin) + ")" }}
              >
                <div>
                  {(employee?.avatar_config?.length === 5
                    ? employee.avatar_config
                    : s.avatar
                  )
                    .filter(Boolean)
                    .map((a) => (
                      <span
                        key={a}
                        style={{ backgroundImage: "url(" + path(a) + ")" }}
                      />
                    ))}
                </div>
                <b>{s.card === "You" ? s.displayName : s.card.slice(0, 8)}</b>
                <p>
                  {employee?.role || "Owner"} ·{" "}
                  {s.card === "You" ? s.status : "Online"}
                  <br />
                  Focus streak　{employee?.focus_streak ?? streak}
                  <br />
                  {new Date().toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                  <br />
                  <img
                    alt="Role badge"
                    src={path(
                      employee?.role === "exec"
                        ? "badge_exec_crown"
                        : employee?.role === "lead"
                          ? "badge_lead_star"
                          : "badge_admin_shield",
                    )}
                  />
                  {(employee?.focus_streak ?? streak) > 0 && (
                    <img alt="Focus streak" src={path("badge_focus_flame")} />
                  )}
                </p>
              </div>
            ) : s.modal === "Chat" ? (
              <>
                <div className="tabs">{["global","room","dm"].map(c=><PixelTab key={c} disabled={c==="dm"} aria-pressed={channel===c} onClick={()=>setChannel(c)}>{c}</PixelTab>)}</div><div className="messages">
                  {chat.length
                    ? chat.filter(m=>(m.channel||"global")===(channel==="global"?channel:s.zone||"floor")).map((m, i) => (
                        <p key={i}>
                          <b>You</b>　{m.time}
                          <br />
                          {m.body}
                        </p>
                      ))
                    : "No messages yet."}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!draft.trim()) return;
                    const next = [
                      ...chat,
                      {
                        body: draft.trim(),channel:channel==="global"?channel:s.zone||"floor",
                        time: new Date().toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        }),
                      },
                    ];
                    C(next);
                    localStorage.setItem("floor-chat", JSON.stringify(next));
                    D("");
                  }}
                >
                  <input
                    aria-label="Message"
                    placeholder="Write a message…"
                    value={draft}
                    onChange={(e) => D(e.target.value)}
                  />
                  <button>Send</button>
                </form>
              </>
            ) : s.modal === "Emotes" ? (
              <div className="inventory">
                {assets
                  .filter((a) => a.subcategory === "emotes")
                  .map((a) => (
                    <button
                      key={a.id}
                      onClick={() => {
                        emit("EMOTE", a.id);
                        open("");
                      }}
                    >
                      <img src={path(a.id)} alt="" />
                      {a.name}
                    </button>
                  ))}
              </div>
            ) : s.modal === "Whiteboard" ? (
              <Whiteboard zone={s.online ? s.zone : ""} />
            ) : s.modal === "Status sign" ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const value = new FormData(e.currentTarget).get(
                    "sign",
                  ) as string;
                  set({
                    layout: {
                      ...s.layout,
                      items: s.layout.items.map((i) =>
                        i === s.nearby ? { ...i, text: value } : i,
                      ),
                    },
                  });
                  open("");
                }}
              >
                <input
                  name="sign"
                  defaultValue={s.nearby?.text || "Welcome to the office"}
                />
                <button>Save sign</button>
              </form>
            ) : (
              <p>{s.nearby && s.assets[s.nearby.asset_id]?.name}</p>
            )}
          </article>
        </div>
      )}
      <Session />
    </div>
  );
}
