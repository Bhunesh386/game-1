import { avatarOverlays, speakingAvatars } from "./avatarOverlays";
import * as Phaser from "phaser";
import {
  useGameStore,
  get,
  set,
  on,
  emit,
  notice,
} from "../store/useGameStore";
import { inside, within, Item } from "../lib/game";
import { canPlace } from "./BlueprintEditor";
export class OfficeScene extends Phaser.Scene {
  x = 9;
  y = 8;
  dir = 0;
  moving = false;
  sit = false;
  boost = 0;
  knocks = new Map<string, number>();
  map!: Phaser.GameObjects.Container;
  player!: Phaser.GameObjects.Container;
  hint!: Phaser.GameObjects.Image;
  cursor!: Phaser.GameObjects.Image;
  keys!: Record<string, Phaser.Input.Keyboard.Key>;
  target: Item | null = null;
  preload() {
    for (const a of Object.values(get().assets)) {
      const url = "/assets/" + a.path;
      if (a.path.endsWith(".wav")) this.load.audio(a.id, url);
      else if (a.category === "characters" || a.animated)
        this.load.spritesheet(a.id, url, {
          frameWidth:
            a.category === "characters" ? 32 : a.pixelWidth / a.frames,
          frameHeight: a.category === "characters" ? 32 : a.pixelHeight,
        });
      else this.load.image(a.id, url);
      for (const [k, path] of Object.entries(a.states || {}))
        this.load.image(a.id + "_" + k, "/assets/" + path);
    }
  }
  create() {
    this.map = this.add.container();
    this.draw();
    this.player = this.add
      .container(this.x * 32, this.y * 32)
      .setSize(32, 32)
      .setDepth(5000)
      .setInteractive(
        new Phaser.Geom.Rectangle(16, 16, 32, 32),
        Phaser.Geom.Rectangle.Contains,
      );
    this.player.on("pointerdown", () => set({ modal: "Card", card: "You" }));
    this.dress();
    this.cameras.main
      .setZoom(get().zoom)
      .startFollow(this.player, true, 0.14, 0.14, -16, -16);
    this.sound.volume = get().volume / 100;
    this.hint = this.add
      .image(0, 0, "hud_keycap_e")
      .setDepth(6000)
      .setVisible(false);
    this.cursor = this.add
      .image(0, 0, "grid_valid")
      .setOrigin(0)
      .setDepth(7000)
      .setVisible(false);
    this.keys = this.input.keyboard!.addKeys(
      "W,A,S,D,UP,LEFT,DOWN,RIGHT,E",
      false,
    ) as typeof this.keys;
    const walk = () => this.walkDesk();
    window.addEventListener("walk-desk", walk);
    this.events.once("shutdown", () =>
      window.removeEventListener("walk-desk", walk),
    );
    const stops = [
      useGameStore.subscribe((now, old) => {
        if (now.zoom !== old.zoom) this.cameras.main.setZoom(now.zoom);
        if (now.volume !== old.volume) this.sound.volume = now.volume / 100;
        if (now.avatar !== old.avatar) this.dress();
        if (now.layout !== old.layout || now.deskStatus !== old.deskStatus)
          this.draw();
        if (!now.tool) this.cursor.setVisible(false);
      }),
      on("INTERACT", () => this.act()),
      on("EMOTE", (id) => this.bubble(id)),
      on("KNOCK", () => {
        if (!this.target) return;
        const key = this.target.x + "," + this.target.y;
        if (Date.now() < (this.knocks.get(key) || 0)) {
          notice("Please wait before knocking again");
          return;
        }
        this.knocks.set(key, Date.now() + 20000);
        this.sound.play("door_knock");
        emit("KNOCK_SENT", undefined);
        this.bubble("emote_exclaim");
        notice("Knock sent");
      }),
    ];
    const peers = new Map<string, Phaser.GameObjects.Container>();
    const alignOverlays = () => {
      if (!avatarOverlays.size) return;
      const camera = this.cameras.main;
      const rect = this.game.canvas.getBoundingClientRect();
      for (const [id, element] of avatarOverlays) {
        const sprite = id === get().currentUser ? this.player : peers.get(id);
        element.hidden = !sprite;
        if (!sprite) continue;
        const screenX =
          camera.x + (sprite.x + 16 - camera.worldView.x) * camera.zoomX;
        const screenY =
          camera.y + (sprite.y - camera.worldView.y) * camera.zoomY;
        element.style.left =
          rect.left + (screenX * rect.width) / this.scale.width + "px";
        element.style.top =
          rect.top + (screenY * rect.height) / this.scale.height + "px";
      }
    };
    const previouslySpeaking = new Set<Phaser.GameObjects.Container>();
    const animateSpeakers = () => {
      const active = new Set<Phaser.GameObjects.Container>();
      for (const id of speakingAvatars) {
        const actor = id === get().currentUser ? this.player : peers.get(id);
        if (!actor) continue;
        active.add(actor);
        const offset = Math.floor(this.time.now / 160) % 2;
        actor.each((part: Phaser.GameObjects.Sprite) => part.setY(-offset));
      }
      for (const actor of previouslySpeaking) {
        if (!active.has(actor) && actor.active)
          actor.each((part: Phaser.GameObjects.Sprite) => part.setY(0));
      }
      previouslySpeaking.clear();
      active.forEach((actor) => previouslySpeaking.add(actor));
    };
    this.events.on("postupdate", animateSpeakers);
    stops.push(() => this.events.off("postupdate", animateSpeakers));
    this.game.events.on("postrender", alignOverlays);
    stops.push(() => this.game.events.off("postrender", alignOverlays));
    const remote = (event: Event) => {
      const data = (event as CustomEvent).detail;
      let sprite = peers.get(data.user);
      if (!sprite) {
        sprite = this.add.container(data.x, data.y);
        for (const id of (data.avatar || []).slice(0, 5)) {
          if (get().assets[id]?.category === "characters")
            sprite.add(this.add.sprite(0, 0, id).setOrigin(0));
        }
        sprite
          .setInteractive(
            new Phaser.Geom.Rectangle(0, 0, 32, 32),
            Phaser.Geom.Rectangle.Contains,
          )
          .on("pointerdown", () => set({ modal: "Card", card: data.user }));
        peers.set(data.user, sprite);
      }
      sprite.setDepth(5000 + data.y / 1000);
      sprite.each((part: Phaser.GameObjects.Sprite) =>
        part.setFrame(data.frame || 0),
      );
      this.tweens.killTweensOf(sprite);
      this.tweens.add({ targets: sprite, x: data.x, y: data.y, duration: 75 });
    };
    window.addEventListener("office-peer", remote);
    stops.push(() => window.removeEventListener("office-peer", remote));
    this.events.once("shutdown", () => {
      stops.forEach((s) => s());
      set({ ready: false });
    });
    let anchor: { x: number; y: number } | null = null;
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      if (get().tool.startsWith("zone:"))
        anchor = { x: Math.floor(p.worldX / 32), y: Math.floor(p.worldY / 32) };
    });
    this.input.on("pointerup", (p: Phaser.Input.Pointer) => {
      if (!anchor || !get().tool.startsWith("zone:")) return;
      const { layout, tool, assets } = get(),
        x = Math.floor(p.worldX / 32),
        y = Math.floor(p.worldY / 32);
      const bounds = {
        x: Math.min(anchor.x, x),
        y: Math.min(anchor.y, y),
        w: Math.abs(anchor.x - x) + 1,
        h: Math.abs(anchor.y - y) + 1,
      };
      anchor = null;
      const type = tool.slice(5) as
        "private_office" | "conference_room" | "desk_plot";
      if (
        type !== "desk_plot" &&
        !layout.items.some(
          (i) => assets[i.asset_id].states && within(i.x, i.y, bounds),
        )
      ) {
        notice("Include a doorway in the room boundary");
        return;
      }
      const id = crypto.randomUUID();
      set({
        layout: {
          ...layout,
          zones: [
            ...layout.zones,
            {
              id,
              name: type.replace("_", " "),
              type,
              bounds,
              assigned_user_id: type === "desk_plot" ? "local" : undefined,
            },
          ],
        },
        tool: "",
      });
      notice("Zone created");
    });
    this.input.on("pointermove", (p: Phaser.Input.Pointer) =>
      this.edit(p, false),
    );
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) =>
      this.edit(p, true),
    );
    set({ ready: true });
  }
  bubble(id: string) {
    const b = this.add
      .image(this.player.x + 16, this.player.y - 5, id)
      .setDepth(6100);
    this.tweens.add({
      targets: b,
      y: b.y - 12,
      duration: 1100,
      onComplete: () => b.destroy(),
    });
  }
  dress() {
    this.player.removeAll(true);
    for (const id of get().avatar.filter(Boolean))
      this.player.add(this.add.sprite(0, 0, id, this.dir * 4).setOrigin(0));
  }
  draw() {
    this.map.removeAll(true);
    const { assets, layout } = get();
    const depth = ["floor", "rug", "wall", "furniture", "surface"];
    for (const i of [...layout.items].sort(
      (a, b) =>
        depth.indexOf(assets[a.asset_id].layer) -
          depth.indexOf(assets[b.asset_id].layer) || a.y - b.y,
    )) {
      const a = assets[i.asset_id],
        s = this.add
          .sprite(
            i.x * 32,
            i.y * 32,
            a.states ? a.id + "_" + (i.state || "closed") : a.id,
          )
          .setOrigin(0);
      this.map.add(s);
      if (a.animated) {
        if (!this.anims.exists(a.id))
          this.anims.create({
            key: a.id,
            frames: this.anims.generateFrameNumbers(a.id),
            frameRate: a.fps,
            repeat: -1,
          });
        s.play(a.id);
      }
    }
    const desk = this.desk();
    if (desk)
      this.map.add(
        this.add.text(
          desk.x * 32,
          desk.y * 32 - 8,
          "MY DESK · " + get().deskStatus.slice(0, 18),
          {
            font: "8px monospace",
            color: "#ffedac",
            backgroundColor: "#263a39",
          },
        ),
      );
  }
  edit(p: Phaser.Input.Pointer, apply: boolean) {
    const { tool, layout, assets, admin, unlock } = get();
    if (!tool) return;
    const x = Math.floor(p.worldX / 32),
      y = Math.floor(p.worldY / 32),
      a = assets[tool];
    if (tool.startsWith("zone:")) {
      this.cursor.setVisible(true).setPosition(x * 32, y * 32);
      return;
    }
    if (tool === "remove") {
      const hit = [...layout.items]
        .reverse()
        .find(
          (i) =>
            inside(i, assets[i.asset_id], x, y) &&
            assets[i.asset_id].layer !== "floor",
        );
      if (
        apply &&
        hit &&
        (admin ||
          layout.zones.some(
            (z) =>
              z.assigned_user_id === get().currentUser &&
              within(x, y, z.bounds),
          ))
      ) {
        if (get().online && !admin) {
          window.dispatchEvent(
            new CustomEvent("personal-edit", { detail: { remove: hit.id } }),
          );
          return;
        }
        set({
          layout: { ...layout, items: layout.items.filter((i) => i !== hit) },
        });
        this.sound.play("item_remove");
      }
      return;
    }
    const valid = canPlace(
      a,
      x,
      y,
      layout,
      assets,
      admin,
      unlock || get().entitlements.includes(tool),
      get().currentUser,
    );
    this.cursor
      .setPosition(x * 32, y * 32)
      .setVisible(true)
      .setTexture(valid ? "grid_valid" : "grid_invalid");
    if (apply && valid) {
      if (get().online && !admin) {
        window.dispatchEvent(
          new CustomEvent("personal-edit", {
            detail: { a: tool, xx: x, yy: y },
          }),
        );
        return;
      }
      const items = layout.items.filter(
        (i) =>
          !(
            a.layer === "floor" &&
            assets[i.asset_id].layer === "floor" &&
            i.x === x &&
            i.y === y
          ),
      );
      set({
        layout: { ...layout, items: [...items, { asset_id: tool, x, y }] },
      });
      this.sound.play("item_place");
    }
  }
  desk() {
    const { layout, currentUser, assets } = get();
    return layout.items.find(
      (i) =>
        assets[i.asset_id].subcategory === "desks" &&
        layout.zones.some(
          (z) =>
            z.assigned_user_id === currentUser && within(i.x, i.y, z.bounds),
        ),
    );
  }
  route: number[] = [];
  walkDesk() {
    const desk = this.desk();
    if (!desk) {
      notice("No assigned desk");
      return;
    }
    const { layout, assets } = get(),
      queue = [{ x: this.x, y: this.y, path: [] as number[] }],
      seen = new Set<string>();
    for (let k = 0; k < queue.length; k++) {
      const p = queue[k];
      if (p.x === desk.x && p.y === desk.y + 1) {
        this.route = p.path;
        this.dir = 3;
        return;
      }
      for (let d = 0; d < 4; d++) {
        const x = p.x + [0, -1, 1, 0][d],
          y = p.y + [1, 0, 0, -1][d],
          key = x + "," + y;
        if (
          seen.has(key) ||
          x < 0 ||
          y < 0 ||
          x >= layout.grid_width ||
          y >= layout.grid_height ||
          layout.items.some(
            (i) =>
              assets[i.asset_id].solid &&
              i.state !== "open" &&
              inside(i, assets[i.asset_id], x, y),
          )
        )
          continue;
        seen.add(key);
        queue.push({ x, y, path: [...p.path, d] });
      }
    }
    notice("No walkable path to your desk");
  }
  act() {
    const i = this.target;
    if (!i) return;
    const { assets, layout } = get(),
      a = assets[i.asset_id];
    if (i === this.desk()) {
      const chair = layout.items.find(
        (v) =>
          v.x === i.x &&
          v.y === i.y + 1 &&
          assets[v.asset_id].interactionType === "sit",
      );
      if (chair) {
        this.x = chair.x;
        this.y = chair.y;
        this.player.setPosition(this.x * 32, this.y * 32);
        set({ position: { x: this.x, y: this.y } });
      }
      this.dir = 3;
      this.pose(19);
      this.sit = true;
      set({ modal: "Desk Terminal" });
      return;
    }
    if (a.states) {
      if (i.state === "locked") {
        emit("DOOR_LOCKED_KNOCK", i);
        return;
      }
      set({
        layout: {
          ...layout,
          items: layout.items.map((v) =>
            v === i
              ? { ...v, state: v.state === "open" ? "closed" : "open" }
              : v,
          ),
        },
      });
      this.sound.play("door_open");
    } else if (a.interactionType === "sit") {
      this.x = i.x;
      this.y = i.y;
      this.player.setPosition(i.x * 32, i.y * 32);
      this.sit = true;
      this.pose(18);
    } else if (a.interactionType === "coffee") {
      this.boost = Date.now() + 10000;
      this.bubble("kudos_coffee");
      notice("Coffee boost · 10 seconds");
    } else
      set({
        modal: a.interactionType === "status_sign" ? "Status sign" : a.name,
      });
  }
  pose(frame: number) {
    this.player.each((s: Phaser.GameObjects.Sprite) => s.setFrame(frame));
  }
  update() {
    if (
      document.activeElement?.matches(
        "input,textarea,select,[contenteditable=true]",
      ) ||
      !this.keys ||
      this.moving ||
      get().modal ||
      get().tool
    )
      return;
    const k = this.keys,
      dir =
        k.DOWN.isDown || k.S.isDown
          ? 0
          : k.LEFT.isDown || k.A.isDown
            ? 1
            : k.RIGHT.isDown || k.D.isDown
              ? 2
              : k.UP.isDown || k.W.isDown
                ? 3
                : (this.route.shift() ?? -1);
    if (dir >= 0) this.dir = dir;
    const dx = [0, -1, 1, 0][this.dir],
      dy = [1, 0, 0, -1][this.dir],
      x = this.x + dx,
      y = this.y + dy,
      { layout, assets } = get();
    const candidates = layout.items.filter((i) =>
      inside(i, assets[i.asset_id], x, y),
    );
    const desk = this.desk();
    const target =
      (desk && Math.abs(this.x - desk.x) + Math.abs(this.y - desk.y) === 1
        ? desk
        : null) ||
      candidates.find((i) => assets[i.asset_id].interactive) ||
      null;
    if (this.target !== target) {
      this.target = target;
      set({ nearby: target });
    }
    this.hint
      .setVisible(!!target)
      .setPosition((target?.x ?? x) * 32 + 16, (target?.y ?? y) * 32 - 2);
    if (Phaser.Input.Keyboard.JustDown(k.E)) {
      this.act();
      return;
    }
    if (dir < 0) return;
    this.sit = false;
    this.pose(dir * 4);
    if (
      x < 0 ||
      y < 0 ||
      x >= layout.grid_width ||
      y >= layout.grid_height ||
      candidates.some((i) => assets[i.asset_id].solid && i.state !== "open")
    ) {
      if (target?.state === "locked") emit("DOOR_LOCKED_KNOCK", target);
      return;
    }
    this.moving = true;
    this.x = x;
    this.y = y;
    this.pose(dir * 4 + ((x + y) % 2 ? 1 : 3));
    let lastTick = -100;
    this.tweens.add({
      targets: this.player,
      onUpdate: () => {
        if (this.time.now - lastTick >= 55) {
          lastTick = this.time.now;
          this.player.setDepth(5000 + this.player.y / 1000);
          window.dispatchEvent(
            new CustomEvent("office-step", {
              detail: {
                x: this.player.x,
                y: this.player.y,
                frame: dir * 4 + 1,
              },
            }),
          );
        }
      },
      x: x * 32,
      y: y * 32,
      duration: Date.now() < this.boost ? 95 : 175,
      onComplete: () => {
        this.moving = false;
        this.pose(dir * 4);
        window.dispatchEvent(
          new CustomEvent("office-step", {
            detail: { x: x * 32, y: y * 32, frame: dir * 4 },
          }),
        );
        const z = layout.zones.find((z) => within(x, y, z.bounds))?.id || "";
        if (get().zone !== z) emit("ZONE_ENTERED", z);
        set({ zone: z, position: { x, y } });
      },
    });
  }
}
