"use client";
import { useRef, useEffect, useState, type PointerEvent } from "react";
import { db } from "../../lib/session";

const palette = [
  "#305f50",
  "#3265a8",
  "#b44662",
  "#b26818",
  "#754bb0",
  "#273b32",
];
const tools = ["Pen", "Line", "Rectangle", "Eraser", "Sticky note"] as const;
type Tool = (typeof tools)[number];
type Mark = {
  points: number[];
  tool?: Tool;
  color?: string;
  width?: number;
  text?: string;
};

function paint(canvas: HTMLCanvasElement | null, v: Mark) {
  const c = canvas?.getContext("2d");
  if (!c || !Array.isArray(v?.points) || !v.points.every(Number.isFinite))
    return;
  const [x, y, endX, endY] = v.points;
  if (x === undefined || y === undefined) return;
  const color = palette.includes(v.color || "") ? v.color! : palette[0];
  c.save();
  c.lineWidth = Math.max(1, Math.min(24, Number(v.width) || 2));
  c.strokeStyle = color;
  c.lineCap = "round";
  c.lineJoin = "round";
  if (v.text && typeof v.text === "string") {
    c.fillStyle = "#f4d284";
    c.fillRect(x, y, 128, 28);
    c.fillStyle = color;
    c.font = "12px monospace";
    c.fillText(v.text.slice(0, 24), x + 4, y + 18, 120);
  } else if (endX !== undefined && endY !== undefined) {
    if (v.tool === "Eraser") c.globalCompositeOperation = "destination-out";
    if (v.tool === "Rectangle") c.strokeRect(x, y, endX - x, endY - y);
    else if (x === endX && y === endY) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y, c.lineWidth / 2, 0, Math.PI * 2);
      c.fill();
    } else {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(endX, endY);
      c.stroke();
    }
  }
  c.restore();
}
export function Whiteboard({ zone }: { zone: string }) {
  const canvas = useRef<HTMLCanvasElement>(null),
    preview = useRef<HTMLCanvasElement>(null);
  const channel = useRef<ReturnType<NonNullable<typeof db>["channel"]> | null>(
    null,
  );
  const last = useRef<number[] | null>(null);
  const [tool, T] = useState<Tool>("Pen"),
    [color, C] = useState(palette[0]),
    [width, W] = useState(3),
    [text, N] = useState("");
  function cancel() {
    last.current = null;
    preview.current?.getContext("2d")?.clearRect(0, 0, 400, 250);
  }
  useEffect(() => {
    cancel();
    canvas.current?.getContext("2d")?.clearRect(0, 0, 400, 250);
    if (!db || !zone) return;
    const c = db
      .channel("board:" + zone, { config: { private: true } })
      .on("broadcast", { event: "draw" }, ({ payload }) =>
        paint(canvas.current, payload as Mark),
      )
      .subscribe();
    channel.current = c;
    return () => {
      channel.current = null;
      void db!.removeChannel(c);
    };
  }, [zone]);
  function commit(points: number[], note?: string) {
    const mark = { points, tool, color, width, text: note };
    paint(canvas.current, mark);
    void channel.current?.send({
      type: "broadcast",
      event: "draw",
      payload: mark,
    });
  }
  function point(e: PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * 400) / r.width,
      ((e.clientY - r.top) * 250) / r.height,
    ];
  }
  const shape = tool === "Rectangle" || tool === "Line";
  return (
    <div className="boardTools">
      <div role="group" aria-label="Drawing tool">
        {tools.map((t) => (
          <button
            key={t}
            aria-pressed={tool === t}
            onClick={() => {
              cancel();
              T(t);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <label>
        Ink{" "}
        <select value={color} onChange={(e) => C(e.target.value)}>
          {palette.map((c, i) => (
            <option key={c} value={c}>
              {["Forest", "Blue", "Berry", "Amber", "Violet", "Charcoal"][i]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Thickness · {width}px
        <input
          type="range"
          min="1"
          max="24"
          value={width}
          onChange={(e) => W(+e.target.value)}
        />
      </label>
      {tool === "Sticky note" && (
        <input
          aria-label="Sticky note text"
          placeholder="Write a note, then click the board"
          value={text}
          maxLength={24}
          onChange={(e) => N(e.target.value)}
        />
      )}
      <div className="boardPaper">
        <canvas
          ref={canvas}
          width={400}
          height={250}
          aria-label="Whiteboard drawing surface"
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            const pt = point(e);
            if (tool === "Sticky note") {
              if (text.trim()) {
                commit(pt, text.trim());
                N("");
              }
              return;
            }
            e.currentTarget.setPointerCapture(e.pointerId);
            last.current = pt;
            if (!shape) commit([...pt, ...pt]);
          }}
          onPointerMove={(e) => {
            if (!e.isPrimary || !last.current) return;
            const pt = point(e),
              points = [...last.current, ...pt];
            if (shape) {
              preview.current?.getContext("2d")?.clearRect(0, 0, 400, 250);
              paint(preview.current, { points, tool, color, width });
            } else {
              commit(points);
              last.current = pt;
            }
          }}
          onPointerUp={(e) => {
            if (!e.isPrimary) return;
            if (last.current) commit([...last.current, ...point(e)]);
            cancel();
          }}
          onPointerCancel={cancel}
          onLostPointerCapture={cancel}
        />
        <canvas ref={preview} width={400} height={250} aria-hidden="true" />
      </div>
    </div>
  );
}
