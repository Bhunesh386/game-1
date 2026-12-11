import { create } from "zustand";
import { Asset, Layout, starter, Item } from "../lib/game";
export const avatar = [
  "body_tone_3",
  "",
  "outfit_hoodie",
  "hair_messy",
  "acc_glasses",
];
export const useGameStore = create(() => ({
  members: [] as {
    user_id: string;
    role: string;
    focus_streak: number;
    avatar_config: string[];
    card_skin_id: string;
  }[],
  assets: {} as Record<string, Asset>,
  layout: starter(),
  avatar,
  modal: "",
  volume: 65,
  music: 50,
  zoom: 2,
  hints: true,
  deskStatus: "Available",
  theme: "dialogue_box_9slice",
  skin: "trainer_card_frame",
  tool: "",
  admin: true,
  unlock: false,
  zone: "",
  huddle: "",
  nearby: null as Item | null,
  toast: "",
  ready: false,
  online: false,
  entitlements: [] as string[],
  workspaceId:"",displayName:"You",
  currentUser: "local",
  status: "Online",
  position: { x: 9, y: 8 },
  card: "You",
}));
export const set = useGameStore.setState,
  get = useGameStore.getState;
type Events = {
  ZONE_ENTERED: string;
  DOOR_LOCKED_KNOCK: Item;
  DESK_TALK_REQUESTED: string;
  INTERACT: void;
  KNOCK: void;
  KNOCK_SENT: void;
  EMOTE: string;
};
const bus = new EventTarget();
export function emit<K extends keyof Events>(type: K, value: Events[K]) {
  bus.dispatchEvent(new CustomEvent(type, { detail: value }));
}
export function on<K extends keyof Events>(
  type: K,
  cb: (v: Events[K]) => void,
) {
  const fn = (e: Event) => cb((e as CustomEvent).detail);
  bus.addEventListener(type, fn);
  return () => bus.removeEventListener(type, fn);
}
let timer: ReturnType<typeof setTimeout>;
export function notice(toast: string) {
  set({ toast });
  clearTimeout(timer);
  timer = setTimeout(() => set({ toast: "" }), 3200);
}
