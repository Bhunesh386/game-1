import { Asset, Layout, inside, within } from "../lib/game";
export function canPlace(
  a: Asset,
  x: number,
  y: number,
  map: Layout,
  assets: Record<string, Asset>,
  admin: boolean,
  unlocked: boolean,
  user = "local",
) {
  if (a.tier === "paid" && !unlocked) return false;
  for (let dx = 0; dx < (a.widthTiles || 1); dx++)
    for (let dy = 0; dy < (a.heightTiles || 1); dy++) {
      const xx = x + dx,
        yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= map.grid_width || yy >= map.grid_height)
        return false;
      if (
        !admin &&
        !map.zones.some(
          (z) => z.assigned_user_id === user && within(xx, yy, z.bounds),
        )
      )
        return false;
      const under = map.items
        .filter((i) => inside(i, assets[i.asset_id], xx, yy))
        .map((i) => assets[i.asset_id]);
      if (a.layer === "floor") {
        if (!admin) return false;
        continue;
      }
      if (!under.some((v) => v.layer === "floor")) return false;
      if (a.surfaceItem && !under.some((v) => v.supportsSurface)) return false;
      if (a.wallMounted && !under.some((v) => v.layer === "wall")) return false;
      if (!a.wallMounted && under.some((v) => v.layer === a.layer))
        return false;
      if (!a.surfaceItem && !a.wallMounted && under.some((v) => v.solid))
        return false;
    }
  return true;
}
