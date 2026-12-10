export type Asset = {
  id: string;
  name: string;
  path: string;
  category: string;
  subcategory: string;
  layer: string;
  solid: boolean;
  supportsSurface: boolean;
  surfaceItem: boolean;
  wallMounted: boolean;
  tier: string;
  animated: boolean;
  frames: number;
  fps: number;
  pixelWidth: number;
  pixelHeight: number;
  widthTiles?: number;
  heightTiles?: number;
  interactive: boolean;
  interactionType?: string;
  states?: Record<string, string>;
};
export type Item = {
  id?: string;
  owner_id?: string;
  asset_id: string;
  x: number;
  y: number;
  state?: string;
  text?: string;
};
export type Zone = {
  id: string;
  name: string;
  type: "conference_room" | "private_office" | "desk_plot" | "common_area";
  bounds: { x: number; y: number; w: number; h: number };
  assigned_user_id?: string;
  is_locked?: boolean;
};
export type Layout = {
  grid_width: number;
  grid_height: number;
  items: Item[];
  zones: Zone[];
};
export const within = (x: number, y: number, b: Zone["bounds"]) =>
  x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h;
export const inside = (i: Item, a: Asset, x: number, y: number) =>
  within(x, y, { x: i.x, y: i.y, w: a.widthTiles || 1, h: a.heightTiles || 1 });
export const starter = (): Layout => {
  const items: Item[] = [];
  const put = (asset_id: string, x: number, y: number, state?: string) =>
    items.push({ asset_id, x, y, state });
  for (let x = 0; x < 22; x++)
    for (let y = 0; y < 15; y++) {
      put(
        y < 6
          ? x < 10
            ? "floor_carpet_green"
            : "floor_carpet_blue"
          : "floor_oak_wood",
        x,
        y,
      );
      if (y === 0 || x === 0 || y === 14 || x === 21)
        put("wall_drywall_beige", x, y);
    }
  for (let x = 1; x < 21; x++) {
    put(
      x === 5 || x === 15 ? "door_wood" : "wall_glass_clear",
      x,
      6,
      x === 5 ? "locked" : x === 15 ? "closed" : undefined,
    );
  }
  for (let y = 1; y < 6; y++) put("wall_wood_panel", 10, y);
  for (const [x, y] of [
    [2, 2],
    [12, 9],
    [4, 9],
  ]) {
    put("desk_wood_standard", x, y);
    put("gear_monitor_dual", x, y);
    put("plant_succulent", x + 1, y);
    put("chair_swivel_basic", x, y + 1);
  }
  put("table_boardroom_medium", 13, 2);
  put("prop_whiteboard", 13, 0);
  put("prop_projector_screen", 17, 0);
  for (const x of [13, 15])
    for (const y of [1, 4]) put("chair_guest_wood", x, y);
  put("rug_rect_cream", 16, 10);
  put("sofa_fabric_2seat", 17, 10);
  put("pet_sleeping_cat", 18, 12);
  put("prop_coffee_machine", 2, 12);
  put("prop_status_sign", 5, 9);
  put("prop_reception_desk", 7, 12);
  put("bookshelf_tall", 2, 1);
  for (const [x, y] of [
    [8, 1],
    [19, 1],
    [1, 7],
    [19, 8],
    [11, 12],
  ])
    put("plant_fern", x, y);
  return {
    grid_width: 22,
    grid_height: 15,
    items,
    zones: [
      {
        id: "studio",
        name: "Alex’s office",
        type: "private_office",
        assigned_user_id: "alex",
        is_locked: true,
        bounds: { x: 1, y: 1, w: 9, h: 5 },
      },
      {
        id: "meeting",
        name: "Meeting room",
        type: "conference_room",
        bounds: { x: 11, y: 1, w: 10, h: 5 },
      },
      {
        id: "desk",
        name: "Your desk",
        type: "desk_plot",
        assigned_user_id: "local",
        bounds: { x: 3, y: 8, w: 5, h: 4 },
      },
    ],
  };
};
