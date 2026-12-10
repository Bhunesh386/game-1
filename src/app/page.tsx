"use client";
import { useEffect, useState } from "react";
import { Session } from "../components/Session";
import Canvas from "../components/Canvas";
import {
  get,
  set,
  useGameStore as useStore,
  emit,
  notice,
} from "../store/useGameStore";
import { Zone } from "../lib/game";
const nav = ["Office", "Blueprint", "Avatar", "Options", "Workspace"];
export default function Page() {
  const s = useStore(),
    [query, Q] = useState(""),
    [chat, C] = useState<{ body: string; time: string }[]>([]),
    [draft, D] = useState(""),
    [until, U] = useState(0),
    [remaining, R] = useState(0),
    [streak, F] = useState(0);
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
          v.skin === old.skin)
      )
        return;
      localStorage.setItem(
        "common-floor-v2",
        JSON.stringify({
          layout: v.layout,
          avatar: v.avatar,
          theme: v.theme,
          skin: v.skin,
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
      if (e.key === "Escape") set({ modal: "", tool: "" });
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
      {assets
        .filter((a) => a.subcategory === category || a.id.startsWith(category))
        .map((a) => (
          <option
            key={a.id}
            value={a.id}
            disabled={
              a.tier === "paid" && !(s.unlock || s.entitlements.includes(a.id))
            }
          >
            {a.name}
            {a.tier === "paid" ? " · Premium" : ""}
          </option>
        ))}
    </select>
  );
  return (
    <div className="shell">
      <aside>
        <div className="brand">
          <b>▦</b> Common Floor
        </div>
        <small>WORKSPACE</small>
        {nav.map((n, i) => (
          <button
            className={
              s.modal === n || (n === "Office" && !s.modal)
                ? "nav active"
                : "nav"
            }
            onClick={() => open(n === "Office" ? "" : n)}
            key={n}
          >
            <span>{["⌂", "▦", "♙", "⚙", "♧"][i]}</span>
            {n}
          </button>
        ))}
        <div className="sidefoot">
          <i /> Local workspace
        </div>
      </aside>
      <main>
        <header>
          <span>
            Workspace　/　<b>Office</b>
          </span>
          <button
            onClick={() => {
              set({ card: "You" });
              open("Card");
            }}
          >
            {s.ready && (
              <img
                alt={s.status}
                src={path(
                  "hud_status_" +
                    (s.status === "In call"
                      ? "incall"
                      : s.status === "Focusing"
                        ? "busy"
                        : "online"),
                )}
              />
            )}
            　You
          </button>
        </header>
        <section className="title">
          <div>
            <small>COMMON FLOOR HQ</small>
            <h1>
              The office<span>.</span>
            </h1>
          </div>
          <button onClick={() => open("Blueprint")}>▦　Build mode</button>
        </section>
        <section className="board">
          <div className="boardhead">
            <strong>
              <i />{" "}
              {s.layout.zones.find((z) => z.id === s.zone)?.name ||
                "Main floor"}
            </strong>
            <span>
              {s.layout.grid_width} × {s.layout.grid_height} tiles
            </span>
          </div>
          <Canvas />
          {!s.ready && <div className="loading">Opening the office…</div>}
          <footer>
            <span>
              <kbd>W A S D</kbd> Move
            </span>
            <button onClick={() => emit("INTERACT", undefined)}>
              <kbd>E</kbd> Interact
            </button>
            <button onClick={() => open("Emotes")}>☺ Emotes</button>
            {s.tool && (
              <button onClick={() => set({ tool: "" })}>Finish placing</button>
            )}
          </footer>
        </section>
        <div className="bottom">
          <button onClick={() => open("Chat")}>▤　Workspace chat</button>
          <button onClick={focus}>
            {until
              ? "◷　" +
                Math.floor(remaining / 60) +
                ":" +
                String(remaining % 60).padStart(2, "0")
              : "◷　Start focus session"}
          </button>
        </div>
      </main>
      {s.toast && (
        <div className="toast" role="status">
          {s.toast}
        </div>
      )}
      {s.modal && (
        <div className="shade">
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
              <button onClick={() => open("")} aria-label="Close">
                ×
              </button>
            </div>
            {s.modal === "Locked office" ? (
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
                <label>
                  Editing scope
                  <select
                    value={s.admin ? "office" : "desk"}
                    onChange={(e) =>
                      set({ admin: e.target.value === "office" })
                    }
                  >
                    <option value="office">Office blueprint</option>
                    <option value="desk">My desk plot</option>
                  </select>
                </label>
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
              ["bodies", "facial_hair", "outfits", "hair", "accessories"].map(
                (g, i) => (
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
                ),
              )
            ) : s.modal === "Options" ? (
              <>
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
                <b>{s.card === "You" ? "You" : s.card.slice(0, 8)}</b>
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
                <div className="messages">
                  {chat.length
                    ? chat.map((m, i) => (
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
                        body: draft.trim(),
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
