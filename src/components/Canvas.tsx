"use client";
import { useRef, useEffect } from "react";
import type Phaser from "phaser";
import { get, set, on, notice } from "../store/useGameStore";
export default function Canvas() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let dead = false,
      game: Phaser.Game | undefined;
    const off = on("DOOR_LOCKED_KNOCK", () => set({ modal: "Locked office" }));
    async function start() {
      const [ph, { OfficeScene }, manifest] = await Promise.all([
        import("phaser"),
        import("../game/OfficeScene"),
        fetch("/assets/assets.json").then((r) => r.json()),
      ]);
      if (dead) return;
      const entries = Object.entries(manifest)
        .filter(([k]) => k !== "meta")
        .flatMap(([, v]) => v as any[]);
      let saved = {};
      try {
        if(!get().online)saved = JSON.parse(localStorage.getItem("common-floor-v2") || "{}");
      } catch {}
      set({
        ...saved, avatar:get().avatar,
        assets: Object.fromEntries(entries.map((a) => [a.id, a])),
      });
      game = new ph.Game({
        type: ph.CANVAS,
        parent: ref.current!,
        width: get().layout.grid_width * 32,
        height: get().layout.grid_height * 32,
        pixelArt: true,
        antialias: false,
        roundPixels: true,
        backgroundColor: "#111418",
        scale: { mode: ph.Scale.RESIZE, autoCenter: ph.Scale.CENTER_BOTH },
        scene: OfficeScene,
        banner: false,
        audio: { disableWebAudio: false },
      });
    }
    start().catch(() => notice("Office could not load. Refresh to retry."));
    return () => {
      dead = true;
      off();
      game?.destroy(true);
    };
  }, []);
  return <div ref={ref} className="canvas" />;
}
