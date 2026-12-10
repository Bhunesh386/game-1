# Office asset pack

Run `python scripts/generate_assets.py` from the repository root with Python 3 and Pillow 10.1 or newer. The generator resolves output paths relative to itself, rewrites the catalogued PNGs and WAVs, builds the contact sheet, and reopens the files for verification. To validate existing art independently, run `python -c "from scripts.generate_assets import verify; verify()"` from the same directory.

## Layout and manifest

Paths in `assets.json` resolve from this directory. The arrays mirror the directory tree.

| Directory | Subdirectories or contents |
|---|---|
| tiles | floors, walls, doors, windows |
| furniture | desks, tables, seating, storage, rugs |
| desk_gear | monitors, tech, accessories |
| decor | plants, wall_art, pets |
| interactive | work, breakroom, gamification |
| characters | bodies, hair, outfits, accessories |
| ui | frames, emotes, kudos |
| sfx | mono PCM WAV cues |

The manifest's `meta` object defines the version, grid, emote size, and character geometry. Each visual has a unique snake_case `id`, display `name`, category, subcategory, default path, and exact file dimensions in pixels. Tile-aligned world objects include integer footprint dimensions in tiles. Place them from the top-left footprint corner. Draw with nearest-neighbor sampling at integer scales. The 8 layers in draw order are floor, rug, wall, furniture, surface, character, overhead, and ui. Y-sort characters by their feet. Center overhead icons above their target.

Use `solid` for collision, `surfaceItem` and `supportsSurface` for placement, and `wallMounted` for wall attachments. Use `tier` for catalog availability. Use `interactive` for interaction eligibility and `interactionType` to select the handler. The fridge and microwave have a null interaction type because the catalog specifies no named handler. Door paths default to closed. Resolve the current state through `states` and use its matching `stateSolid` flag, including false for open.

For animated world objects, crop equal-width horizontal frames, advance at the declared fps, and draw one frame across the tile footprint. Static images declare one frame and zero fps. Character assets use four columns per walking animation and a separate pose row. Sound entries specify id, name, relative path, rounded duration in milliseconds, and sample rate.

## Characters

Composite body → facial_hair → outfit → hair → accessory using identical source rectangles and a common destination. Each sheet measures 128×160. Crop a 32×32 cell at (32 × column, 32 × row).

| Row | Columns 0 through 3 |
|---|---|
| 0 | Down idle, left step, idle, right step |
| 1 | Left-facing walk in the same sequence |
| 2 | Right-facing walk in the same sequence |
| 3 | Up-facing walk in the same sequence |
| 4 | Idle down, idle up, sit down, sit up |

## Replacement workflow

1. Find the asset ID in the manifest. Record its paths, dimensions, footprint, frame layout and fps. Inspect the original at native scale to match placement. Surface props occupy the upper-middle of the tile.
2. Export replacement art as crisp RGBA PNG with the same canvas and filenames. Preserve registration across layers and leave unused pixels transparent. Replace all three state files for a redesigned door. Keep animated strips ordered left to right.
3. For the 48×48 dialogue frame, slice at 16 and 32 on both axes. Preserve the four 16×16 corners, stretch edges along one axis, and fill the center. The 256×160 employee card uses fixed portrait, stats, header and badge regions.
4. Export replacement audio as mono, signed 16-bit PCM WAV at 22050 Hz, shorter than 600 ms, with fades at both ends. Update durationMs if the sample count changes.
5. Run the independent verifier above. To refresh the preview without regenerating custom art, run the following from the repository root. Keep custom files under version control or incorporate the designs into the generator before running a full regeneration.

```python
import json
from scripts.generate_assets import ROOT, contact
catalog = json.loads((ROOT / "assets.json").read_text())
contact([asset for group, assets in catalog.items()
         if group not in ("meta", "sfx") for asset in assets])
```

## Version 2.0.0

The main generator imports `scripts/generate_assets_v2.py`. Running it builds both packs. The original contact sheet covers v1. The labeled `preview_sheet_v2.png` covers all 147 additions, including a layered avatar wearing a full beard, haori, cyan hair and sunglasses.

The expansion adds architectural finishes, lighting, hardware, kitchen and recreation furniture, desktop gear, office signage, companions, celebration props and character customization. New subdirectories include `tiles/lighting`, `characters/facial_hair`, `decor/celebration`, `ui/hud` and `ui/badges`. Printer, chess, walking pad, foosball and podium props use the interaction types `printer`, `chess`, `walk_pad`, `foosball` and `podium`. The optional facial hair layer shares the existing character grid and pose offsets. Skip that layer for clean-shaven avatars.

Select dialogue skins by manifest ID. Dark minimal, cozy wood, blueprint, cyberpunk neon, executive gold, botanical and retro DMG all use the original 48×48 nine-slice geometry. Dark mode, executive gold, cyberpunk and holo prism employee cards share the original 256×160 layout. Toast and call-dock frames use 16-pixel slice margins. For HUD cursors, crop two 16×16 cells and cycle at 4 fps. Status dots are 8×8. Role and streak badges are 16×16.
