"use client";
import { AvatarMedia } from "./AvatarMedia";
import { sound } from "../ui/pixel";
import { useEffect, useRef, useState } from "react";
import { Room, RoomEvent, Track } from "livekit-client";
import { db } from "../../lib/session";
import { notice, set, useGameStore } from "../../store/useGameStore";
export function Dock({
  workspace,
  id,
  kind,
}: {
  workspace: string;
  id: string;
  kind: "zone" | "huddle";
}) {
  const strip = useRef<HTMLDivElement>(null),
    room = useRef<Room | null>(null),
    [connected, C] = useState(false),
    [left, L] = useState(false);
  useEffect(() => {
    if (!id || !db) return;
    const r = new Room();
    room.current = r;
    let alive = true;
    L(false);
    C(false);
    r.on(RoomEvent.TrackSubscribed, (t) => {
      if (
        t.source !== Track.Source.Camera &&
        (t.kind === Track.Kind.Video || t.kind === Track.Kind.Audio)
      ) {
        const el = t.attach();
        strip.current?.appendChild(el);
        if (t.source === Track.Source.ScreenShare) {
          el.dataset.share = "true";
          el.onclick = () => el.classList.toggle("pinned");
        }
      }
    });
    r.on(RoomEvent.TrackUnsubscribed, (t) =>
      t.detach().forEach((e) => e.remove()),
    );
    r.on(RoomEvent.Disconnected, () => {
      if (alive) {
        C(false);
        set({ status: "Online" });
      }
    });
    async function join() {
      const session = (await db!.auth.getSession()).data.session;
      const res = await fetch("/api/livekit/token", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + session?.access_token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ workspaceId: workspace, id, kind }),
      });
      if (!res.ok) throw Error("Room access unavailable");
      const data = await res.json();
      if (!alive) return;
      await r.connect(data.url, data.token);
      if (!alive) {
        await r.disconnect();
        return;
      }
      C(true);
      set({ status: "In call" });
      sound("call_join");
    }
    join().catch((e) => alive && notice(e.message));
    return () => {
      alive = false;
      if (kind === "huddle")
        void db!.rpc("leave_huddle", { w: workspace, h: id });
      const joined = r.state === "connected";
      void r.disconnect();
      set({ status: "Online" });
      if (joined) sound("call_leave");
    };
  }, [workspace, id, kind]);
  const modal = useGameStore((s) => s.modal);
  useEffect(() => {
    if (modal === "Projector Screen")
      strip.current
        ?.querySelector("video[data-share]")
        ?.classList.add("pinned");
  }, [modal]);
  return (
    <>
      {connected && !left && room.current && (
        <AvatarMedia room={room.current} />
      )}
      <div hidden={!connected || left} className="dock">
        <div ref={strip} />
        {["Microphone", "Camera", "Share screen", "Leave"].map((name, i) => (
          <button
            key={name}
            onClick={async () => {
              const r = room.current;
              if (!r) return;
              try {
                const p = r.localParticipant;
                if (i === 0)
                  await p.setMicrophoneEnabled(!p.isMicrophoneEnabled);
                if (i === 1) await p.setCameraEnabled(!p.isCameraEnabled);
                if (i === 2)
                  await p.setScreenShareEnabled(!p.isScreenShareEnabled);
                if (i === 3) {
                  L(true);
                  await r.disconnect();
                  if (kind === "huddle") set({ huddle: "" });
                }
              } catch {
                notice("Media permission unavailable");
              }
            }}
          >
            {name}
          </button>
        ))}
      </div>
    </>
  );
}
