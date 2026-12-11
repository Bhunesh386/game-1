"use client";
import { useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { db } from "../lib/session";
import { Asset, starter } from "../lib/game";
import { blueprint } from "../lib/blueprint";
import { avatar, set } from "../store/useGameStore";

type Profile = { name: string; layers: string[] };
const groups = ["bodies", "facial_hair", "outfits", "hair", "accessories"];
export function GameEntry({ children }: { children: ReactNode }) {
  const [user, U] = useState<User | null>(null),
    [ready, R] = useState(!db),
    [guest, G] = useState(false),
    [signup, S] = useState(false);
  const [profile, P] = useState<Profile | null>(null),
    [name, N] = useState(""),
    [layers, L] = useState(avatar),
    [assets, M] = useState<Asset[]>([]);
  const [pending, W] = useState(""),
    [entered, V] = useState(false),
    [join, J] = useState(false),
    [code, I] = useState(""),
    [rooms, A] = useState<{ id: string; name: string }[]>([]);
  const [busy, B] = useState(false),
    [message, E] = useState("");
  useEffect(() => {
    const invite = new URLSearchParams(location.search).get("invite");
    if (invite) {
      I(invite);
      J(true);
    }
    fetch("/assets/assets.json")
      .then((r) => r.json())
      .then((d) =>
        M(
          Object.entries(d)
            .filter(([k]) => k !== "meta")
            .flatMap(([, v]) => v as Asset[]),
        ),
      )
      .catch(() => E("Could not load character art. Refresh to retry."));
    if (!db) return;
    const sub = db.auth.onAuthStateChange((_, session) => {
      U(session?.user || null);
      R(true);
      if (!session) {
        P(null);
        V(false);
        W("");
      }
    });
    return () => sub.data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!user) return;
    const p = user.user_metadata.office_profile as Profile | undefined;
    if (p?.name && p.layers?.length === 5) {
      P(p);
      N(p.name);
      L(p.layers);
    }
    let live = true;
    db!
      .from("workspaces")
      .select("id,name")
      .then((r) => {
        if (live) A(r.data || []);
      });
    return () => {
      live = false;
    };
  }, [user]);
  function enter(ws: string, p: Profile) {
    set({
      assets: Object.fromEntries(assets.map((a) => [a.id, a])),
      displayName: p.name,
      workspaceId: ws,
      avatar: p.layers,
      online: !!ws,
      currentUser: user?.id || "local",
      modal: "",
    });
    V(true);
  }
  useEffect(() => {
    if (!pending || !profile || !user || !assets.length) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      try {
        const m = await db!
          .from("workspace_members")
          .select("status,ui_theme_id,card_skin_id")
          .eq("workspace_id", pending)
          .eq("user_id", user!.id)
          .single();
        if (m.error) throw m.error;
        if (!live) return;
        if (m.data.status === "active") {
          const r = await db!.rpc("set_style", {
            w: pending,
            avatar: profile!.layers,
            theme: m.data.ui_theme_id || "dialogue_box_9slice",
            skin: m.data.card_skin_id || "trainer_card_frame",
          });
          if (r.error) throw r.error;
          if (live) {
            enter(pending, profile!);
            W("");
          }
          return;
        }
        timer = setTimeout(check, 3000);
      } catch (err) {
        if (live) {
          E((err as Error).message);
          W("");
        }
      }
    }
    void check();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [pending, profile, user?.id, assets]);
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    B(true);
    E("");
    try {
      await fn();
    } catch (err) {
      E((err as Error).message);
    } finally {
      B(false);
    }
  }
  if (entered) return <>{children}</>;
  return (
    <main className="entry">
      <section className="entryPanel">
        <strong>Common Floor</strong>
        {!ready ? (
          <p>Loading account…</p>
        ) : !user && !guest ? (
          <>
            <h1>
              {db
                ? signup
                  ? "Create account"
                  : "Sign in"
                : "Welcome to the office"}
            </h1>
            {db ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void run(async () => {
                    const credentials = {
                      email: String(f.get("email")).trim(),
                      password: String(f.get("password")),
                    };
                    const r = signup
                      ? await db.auth.signUp({
                          ...credentials,
                          options: { emailRedirectTo: location.href },
                        })
                      : await db.auth.signInWithPassword(credentials);
                    if (r.error) throw r.error;
                    if (!r.data.session)
                      E(
                        "Check your email to confirm your account, then sign in.",
                      );
                  });
                }}
              >
                <label>
                  Email
                  <input type="email" required name="email" />
                </label>
                <label>
                  Password
                  <input
                    type="password"
                    required
                    name="password"
                    autoComplete={signup ? "new-password" : "current-password"}
                  />
                </label>
                <button disabled={busy}>
                  {signup ? "Create account" : "Sign in"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    S(!signup);
                    E("");
                  }}
                >
                  {signup ? "Back to sign in" : "Create account"}
                </button>
              </form>
            ) : (
              <>
                <p>
                  Online accounts require Supabase. Create a local player to
                  explore the office.
                </p>
                <button
                  onClick={() => {
                    G(true);
                    const saved = localStorage.getItem("floor-player");
                    if (saved) {
                      try {
                        const p = JSON.parse(saved);
                        if (p.name && p.layers?.length === 5) {
                          P(p);
                          N(p.name);
                          L(p.layers);
                        }
                      } catch {}
                    }
                  }}
                >
                  Play locally
                </button>
              </>
            )}
          </>
        ) : !profile ? (
          <>
            <h1>Create your player</h1>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run(async () => {
                  const p = { name: name.trim(), layers };
                  if (!p.name) throw Error("Enter a display name.");
                  if (user) {
                    const r = await db!.auth.updateUser({
                      data: { office_profile: p },
                    });
                    if (r.error) throw r.error;
                  } else
                    localStorage.setItem("floor-player", JSON.stringify(p));
                  P(p);
                });
              }}
            >
              <div className="entrySprite">
                {layers.filter(Boolean).map((id) => (
                  <i
                    key={id}
                    style={{
                      backgroundImage:
                        "url(/assets/" +
                        assets.find((a) => a.id === id)?.path +
                        ")",
                    }}
                  />
                ))}
              </div>
              <label>
                Display name
                <input
                  required
                  maxLength={32}
                  value={name}
                  onChange={(e) => N(e.target.value)}
                />
              </label>
              <div className="entryChoices">
                {groups.map((g, i) => (
                  <label key={g}>
                    {["Body", "Facial hair", "Outfit", "Hair", "Accessory"][i]}
                    <select
                      value={layers[i]}
                      onChange={(e) =>
                        L(layers.map((v, j) => (j === i ? e.target.value : v)))
                      }
                    >
                      {[1, 4].includes(i) && <option value="">None</option>}
                      {assets
                        .filter(
                          (a) =>
                            a.category === "characters" &&
                            a.subcategory === g &&
                            a.tier === "free",
                        )
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                    </select>
                  </label>
                ))}
              </div>
              <button disabled={busy || !assets.length}>Save player</button>
            </form>
          </>
        ) : pending ? (
          <>
            <h1>Reception</h1>
            <p>
              Checking membership. Sessions with approval enabled open once an
              admin admits you.
            </p>
            <button onClick={() => W("")}>Back to sessions</button>
          </>
        ) : (
          <>
            <h1>{profile.name}’s sessions</h1>
            {guest ? (
              <button onClick={() => enter("", profile)}>
                Enter local office
              </button>
            ) : (
              <>
                <div>
                  {["Host a session", "Join a session"].map((t, i) => (
                    <button
                      aria-pressed={join === !!i}
                      key={t}
                      onClick={() => J(!!i)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <form
                  key={String(join)}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    void run(async () => {
                      const title = String(f.get("title") || "").trim();
                      let invite = code.trim();
                      if (join && invite.includes("://"))
                        invite =
                          new URL(invite).searchParams.get("invite") || "";
                      const r = join
                        ? await db!.rpc("join_office", { code: invite })
                        : await db!.rpc("create_office", { title });
                      if (r.error) throw r.error;
                      if (!join) {
                        A((old) => [...old, { id: r.data, name: title }]);
                        set({
                          layout: starter(),
                          assets: Object.fromEntries(
                            assets.map((a) => [a.id, a]),
                          ),
                        });
                        const seed = await db!.rpc("save_blueprint", {
                          w: r.data,
                          revision: 0,
                          blueprint: blueprint(user!.id),
                        });
                        if (seed.error) throw seed.error;
                      }
                      W(r.data);
                    });
                  }}
                >
                  {join ? (
                    <label>
                      Invite code or link
                      <input
                        required
                        value={code}
                        onChange={(e) => I(e.target.value)}
                      />
                    </label>
                  ) : (
                    <label>
                      Office name
                      <input
                        required
                        name="title"
                        maxLength={80}
                        defaultValue={profile.name + "’s office"}
                      />
                    </label>
                  )}
                  <button disabled={busy || !assets.length}>
                    {join ? "Request entry" : "Create office"}
                  </button>
                </form>
                {rooms.map((r) => (
                  <button key={r.id} onClick={() => W(r.id)}>
                    Enter {r.name}
                  </button>
                ))}
              </>
            )}
            <button onClick={() => P(null)}>Edit character</button>
            {user && (
              <button onClick={() => void db!.auth.signOut()}>Sign out</button>
            )}
          </>
        )}
        {message && <p role="status">{message}</p>}
      </section>
    </main>
  );
}
