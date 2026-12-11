"use client";
import type { ComponentProps, ReactNode } from "react";
import { useGameStore, get } from "../../../store/useGameStore";
export function PixelPanel({
  children,
  className = "",
  frame,
}: {
  children: ReactNode;
  className?: string;
  frame?: string;
}) {
  const theme = useGameStore((s) => s.theme);
  return (
    <section
      className={"pixel " + className}
      style={{
        borderImageSource:
          "url(/assets/ui/" +
          (frame ? "hud/" + frame : "frames/" + theme) +
          ".png)",
      }}
    >
      {children}
    </section>
  );
}
export function PixelButton(props: ComponentProps<"button">) {
  return <button {...props} />;
}
export const PixelTab = PixelButton;
export function PixelToggle({
  value,
  onChange,
  children,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  children: ReactNode;
}) {
  return (
    <PixelButton aria-pressed={value} onClick={() => onChange(!value)}>
      {value ? "■" : "□"} {children}
    </PixelButton>
  );
}
export function PixelSlider({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <label>
      {label} · {value}
      <input
        type="range"
        min={label === "Zoom" ? 1 : 0}
        max={max}
        value={value}
        onChange={(e) => onChange(+e.target.value)}
      />
    </label>
  );
}
export function PixelBadge({ children }: { children: ReactNode }) {
  return <span className="badge">{children}</span>;
}
export function sound(id: string) {
  if (get().volume) {
    const a = new Audio("/assets/sfx/" + id + ".wav");
    a.volume = get().volume / 100;
    void a.play().catch(() => {});
  }
}
