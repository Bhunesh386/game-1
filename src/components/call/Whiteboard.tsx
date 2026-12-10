"use client";
import { useRef, useEffect, useState } from "react";
import { db } from "../../lib/session";
export function Whiteboard({ zone }: { zone: string }) {
  const canvas = useRef<HTMLCanvasElement>(null),
    channel = useRef<ReturnType<NonNullable<typeof db>["channel"]> | null>(
      null,
    ),
    last = useRef<number[] | null>(null),
    [text, T] = useState("");
  function paint(v: { points: number[]; text?: string }) {
    const c = canvas.current?.getContext("2d");
    if (!c || !Array.isArray(v.points) || !v.points.every(Number.isFinite))
      return;
    c.strokeStyle = "#305f50";
    c.lineWidth = 2;
    if (v.text) {
      c.fillStyle = "#f4d284";
      c.fillRect(v.points[0], v.points[1], 128, 28);
      c.fillStyle = "#273b32";
      c.fillText(
        String(v.text).slice(0, 24),
        v.points[0] + 5,
        v.points[1] + 17,
      );
    } else {
      c.beginPath();
      c.moveTo(v.points[0], v.points[1]);
      c.lineTo(v.points[2], v.points[3]);
      c.stroke();
    }
  }
  useEffect(() => {
    const c = db!
      .channel("board:" + zone, { config: { private: true } })
      .on("broadcast", { event: "draw" }, ({ payload }) =>
        paint(payload as any),
      )
      .subscribe();
    channel.current = c;
    return () => {
      void db!.removeChannel(c);
    };
  }, [zone]);
  function draw(v: { points: number[]; text?: string }) {
    paint(v);
    void channel.current?.send({
      type: "broadcast",
      event: "draw",
      payload: v,
    });
  }
  return (
    <div className="session">
      <canvas
        width="400"
        height="250"
        style={{ width: "100%", background: "#fcf9eb", touchAction: "none" }}
        ref={canvas}
        onPointerUp={() => (last.current = null)}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          const r = e.currentTarget.getBoundingClientRect();
          const pt = [
            ((e.clientX - r.left) * 400) / r.width,
            ((e.clientY - r.top) * 250) / r.height,
          ];
          if (text) {
            draw({ points: pt, text });
            T("");
          } else last.current = pt;
        }}
        onPointerMove={(e) => {
          if (!e.buttons || !last.current) return;
          const r = e.currentTarget.getBoundingClientRect(),
            pt = [
              ((e.clientX - r.left) * 400) / r.width,
              ((e.clientY - r.top) * 250) / r.height,
            ];
          draw({ points: [...last.current, ...pt] });
          last.current = pt;
        }}
      />
      <input
        placeholder="Sticky note · click board to place"
        value={text}
        onChange={(e) => T(e.target.value)}
      />
    </div>
  );
}
