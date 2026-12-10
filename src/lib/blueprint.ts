import { get } from "../store/useGameStore";
import { within } from "./game";
export function blueprint(user: string) {
  const { layout, assets } = get();
  const zones = layout.zones.map((z) => ({
    ...z,
    id: z.id.length === 36 ? z.id : crypto.randomUUID(),
    assigned_user_id:
      z.assigned_user_id === "local"
        ? user
        : z.assigned_user_id?.length === 36
          ? z.assigned_user_id
          : null,
    door_tile: layout.items.find(
      (i) =>
        assets[i.asset_id].states &&
        i.x >= z.bounds.x &&
        i.x < z.bounds.x + z.bounds.w &&
        i.y >= z.bounds.y &&
        i.y <= z.bounds.y + z.bounds.h,
    ),
  }));
  const entries = layout.items.map((i) => ({
    ...i,
    zone_id: zones.find((z) => within(i.x, i.y, z.bounds) || z.door_tile === i)
      ?.id,
    layer: assets[i.asset_id].layer,
    metadata: i.text ? { text: i.text } : {},
  }));
  return {
    ...layout,
    zones,
    tiles: entries
      .filter(
        (i) =>
          assets[i.asset_id].category === "tiles" &&
          assets[i.asset_id].subcategory !== "lighting",
      )
      .map((i) => ({
        ...i,
        layer: assets[i.asset_id].states
          ? "door"
          : assets[i.asset_id].subcategory === "windows"
            ? "window"
            : i.layer,
      })),
    items: entries
      .filter(
        (i) =>
          assets[i.asset_id].category !== "tiles" ||
          assets[i.asset_id].subcategory === "lighting",
      )
      .filter((i) => !(i as any).owner_id),
  };
}
