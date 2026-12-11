"use client";
import { useEffect } from "react";
import { get, useGameStore } from "../../../store/useGameStore";
// Quiet four-chord loop. The first gesture unlocks the browser audio device.
export function OfficeMusic() {
  useEffect(() => {
    let context: AudioContext | undefined,
      master: GainNode | undefined,
      timer: ReturnType<typeof setInterval> | undefined,
      bar = 0;
    function play() {
      if (!context || !master || !get().music || document.hidden) return;
      const time = context.currentTime;
      for (const midi of [
        [50, 57, 64],
        [48, 55, 62],
        [53, 60, 67],
        [55, 62, 69],
      ][bar++ % 4]) {
        const tone = context.createOscillator(),
          env = context.createGain();
        tone.type = "sine";
        tone.frequency.value = 440 * 2 ** ((midi - 69) / 12);
        env.gain.setValueAtTime(0, time);
        env.gain.linearRampToValueAtTime(0.035, time + 0.4);
        env.gain.exponentialRampToValueAtTime(0.0001, time + 3.8);
        tone.connect(env).connect(master);
        tone.start(time);
        tone.stop(time + 4);
        tone.onended = () => {
          tone.disconnect();
          env.disconnect();
        };
      }
    }
    function start() {
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = get().music / 100;
      master.connect(context.destination);
      play();
      timer = setInterval(play, 4200);
    }
    window.addEventListener("pointerdown", start, { once: true });
    const off = useGameStore.subscribe((v) => {
      if (master && context)
        master.gain.setTargetAtTime(v.music / 100, context.currentTime, 0.03);
    });
    return () => {
      off();
      window.removeEventListener("pointerdown", start);
      clearInterval(timer);
      void context?.close();
    };
  }, []);
  return null;
}
