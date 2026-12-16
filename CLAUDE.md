# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

"LoL Champion Sorsoló": a static, dependency-free web page (vanilla HTML/CSS/JS, no build step, no package.json, no tests, no linter). You pick a lane, spin a wheel for a League of Legends champion, then spin a second wheel for a "fun build" (items, runes, summoner spells, skill order). UI text, code comments, README and commit messages are in **Hungarian**. Keep that convention.

## Running and deploying

- Local server: `powershell -ExecutionPolicy Bypass -File serve.ps1` serves http://localhost:8792. The workspace launch config `..\.claude\launch.json` defines it as the preview named `lol-sorsolo`. Any static server works.
- The page fetches all game data at runtime, so it needs internet access.
- Deploy: every push to `main` deploys automatically to Vercel at https://lol-sorsolo.vercel.app/, so **a push goes live**. Commit locally and push only when the user asks. To check a deploy, read the commit status with `gh api repos/David24-GH/lol-sorsolo/commits/<sha>/status` (context "Vercel"). Then fetch the live `script.js` and confirm it contains the new code.
- The deployable files are `index.html`, `style.css`, `themes.js`, `i18n.js`, `script.js`, the background images (`*-bg.jpg`, `bg-<n>.jpg`) and the UI frame images (`zaun-ui-*.png`, `piltover-ui-*.png`, `hextech-ui-*.png`, `tuz-ui-*.png`, `fenyiv-ui-*.png`, `atitatott-ui-*.png`, `arnyszigetek-ui-*.png`, `shurima-ui-*.png`, `lunari-ui-*.png`, `hoditok-ui-*.png`, `freljord-ui-*.png`, `csatagep-ui-*.png`, `ionia-ui-*.png`, `bilgewater-ui-*.png`, `runa-ui-*.png`, `noxus-ui-*.png`, `egi-ui-*.png`, `kerekerdo-ui-*.png`, `uresseg-ui-*.png`, `verhold-ui-*.png`, `orokkevalo-ui-*.png`, plus the frame-button logos `*-logo.png` (`bilgewater-logo.png` and the generated logos of non-region frames, see `REGION_LOGOS` and `FRAME_LOGOS`): transparent PNGs used as 9-slice `border-image`s on `.title-plate`, `.step-label`, `.lane-btn`, `.result` and `.history`; the `*-banner.png` ones have a transparent inside and are drawn by `.banner-content::after` around the splash). The `*-ui-pointer.png` images (Piltover, Zaun, Hextech, Tűz, Fényív, Átitatott, Árnyszigetek, Shurima, Lunari, Hódítók, Freljord, Csatagép, Ionia, Bilgewater, Rúna, Noxus, Égi, Kerekerdő, Üresség, Vérhold, Örökkévaló) replace the wheel pointer triangle in their themes; `layoutFrame()` reserves room above the wheel for a pointer taller than the frame top. The Piltover, Hextech, Tűz, Fényív and Átitatott frames have plain, uniform middle strips; their center ornaments are separate crops (`*-top.png`, `*-bot.png`) layered on by a pseudo-element so stretching never distorts them. `serve.ps1` is for local use only.

## Load order and file roles

- `themes.js` loads in `<head>`. It applies the saved frame's color theme before first paint, so there is no flash. It also exposes `window.applyLolTheme`, `window.lolThemePalette`, `window.LOL_THEME` (the palette in use, which canvas drawing and particles read) and color helpers.
- `i18n.js` and then `script.js` load at the end of `<body>`.
- `i18n.js` defines `window.LOL_TEXT.{hu,en}` and `window.LOL_BUILD_TEXT.en`.
  - Values may be functions. `t(key, ...args)` calls them with the args.
  - In HTML, `data-i18n`, `data-i18n-ph` and `data-i18n-aria` mark translatable text, placeholders and aria-labels.
  - Switching language reloads the page. `sessionStorage` (`lolSorsolo.resume`) restores the open entry and tab.
- `script.js` is one IIFE (~3.2k lines) split into sections marked `// ---------- <Név> ----------`. The final `loadData();` starts everything.

## External data (fetched at runtime)

- **Riot Data Dragon** (latest version, `hu_HU` or `en_US`): champions, items, runes, summoner spells, icons and splash art.
- **CommunityDragon**:
  - stat shards (`perks.json`), role and lane icons;
  - champion-select voice and SFX, and the wheel sounds (reroll, thumbnail-click, lock-in) under `rcp-fe-lol-champ-select/.../sounds/`;
  - the 21 level-border images at `rcp-fe-lol-static-assets/global/default/images/uikit/themed-borders/theme-<n>-border.png`.
- Champion → region: a static snapshot (`REGION_CHAMPS`) of Riot Universe data (`universe-meeps.leagueoflegends.com/v1/en_us/search/index.json`, field `associated-faction-slug`). Universe slugs differ from Data Dragon ids for `MonkeyKing` (Wukong) and `Renata`.

## Build generation (big picture)

- `profileOf(champ)` derives AP/AD/tank/melee/mana traits from Riot `info`, tags and range, adjusted by override sets: `AP_EXTRA`, `AD_EXTRA`, `AP_EXCLUDE`, `CRIT_EXTRA`, `ONHIT_EXTRA`, `APTANK_EXTRA`, `INFO_FIX`, …
- `BUILDS` holds the 14 build types. Each has:
  - `pool` (item ids; may be per profile kind `{ap, ad, tank}`) and an optional `rangedPool`;
  - `must`, `boots`, `keystones`, `shards`;
  - `ok(profile)`, which decides whether a champion gets that build.
- Some builds use curated champion lists instead of heuristics: `MS_CHAMPS`, `HASTE_CHAMPS`, `TANK_CHAMPS`, `HP_CHAMPS`, `LIFESTEAL_CHAMPS`, `HEAL_CHAMPS`. `EXTRA_BUILDS` adds community fun builds per champion.
- Lane rules:
  - `LANE_BANS` removes champions from a lane.
  - `LANE_UNLOCKS` re-allows specific champions on a banned lane, but those get **only** their `EXTRA_BUILDS`.
- `buildsFor(champ, lane)` picks the eligible builds. `makeFullBuild` → `chooseItems` assembles the build:
  - the lane decides the item count (top/jungle/mid 5, bot 6, support 4, plus boots, starter or support item);
  - `FIRST_ITEMS` (Hubris, Heartsteel) always go first;
  - mutually exclusive items (`GROUP_COMPONENTS`, `MANUAL_GROUPS`) are not combined;
  - it also picks a "+1" alternative item (`alt`).
- History entries are `{ id, c, l, b, full }`, where `full` is a `serializeBuild` snapshot so `restoreBuild` can recall the exact build. Favorites reuse the same entry ids.

## Frames, themes and challenges

- `FRAMES`: the 21 level borders. All share the same hole geometry (`FRAME_HOLE`) and have a per-frame visible bbox. `layoutFrame()` sizes the wheel so the whole frame fits the column and the screen, with a max zoom of 1.6 because the source images are only 512 px.
- `themes.js` `THEMES[1..21]` are palettes: `gold`, `goldLight`, `goldDark`, `accent`, `bg`, `bg2`, `panel`, `border`, `text`, `muted`.
  - They become CSS variables on `:root` (`--gold`, `--blue` for the accent, `--bg-2`, …), plus `-rgb` triplets for `rgba(var(--gold-rgb), a)`.
  - Frame 0, "no frame", uses the original palette (`BASE`).
  - **Don't hard-code theme colors in `style.css`.** Use the variables so every theme applies.
- Per-frame decoration in `style.css`:
  - frames 1–5 (Piltover, Zaun, Hextech, Tűz, Fényív) have bespoke blocks keyed on `html[data-frame="<n>"]`. Frames 6 (Átitatott), 7 (Árnyszigetek), 8 (Shurima), 9 (Lunari), 10 (Hódítók), 11 (Freljord), 12 (Csatagép), 13 (Ionia), 14 (Bilgewater), 15 (Rúna), 16 (Noxus), 17 (Égi), 18 (Kerekerdő), 19 (Üresség), 20 (Vérhold) and 21 (Örökkévaló) keep their `data-decor` family but have bespoke image-frame blocks placed after the shared 6–21 rules, overriding them. The Árnyszigetek title plate is not 9-sliced (its top edge is a row of gothic arches): it is a background image sized by `--tw` in the image's aspect ratio, and its banner sides use `border-image-repeat: round` so the chains tile instead of stretching. The Shurima panel and banner sides are hieroglyph columns that tile vertically (`stretch round`); the slice edges sit in gaps between glyphs, and the banner pillar tile was flattened (vertical shading removed) so its repeats join seamlessly. The Lunari title plate is a whole background image like Árnyszigetek (its top and bottom edges are curved), and its panel side stones (`lunari-ui-panel-left/right.png`) sit vertically centered on the panel `::before`. The Hódítók title plate is a whole background image too; its panel is a composite whose meander sides tile with `round` (the slice lines sit at the same pattern phase), and the jade-disc crop on `::before` has the bar behind it removed so it fits any tiling; its banner pillars use `stretch round` with one coil of the dragon body as the repeating tile. The Freljord title plate is a whole background image too; its panel is a composite (corner + one textured bar tile + corner) that tiles with `round` in both directions: the sides repeat a four-rune section, with the slice lines in the gaps between runes and below the corner bevels, and the center crystal crops include the full grey arms with alpha-faded ends; its banner top shard strip (`-tile`) and bottom icicle row (`-bot`) repeat with `round` between the corner slices (`content-box` layers on `::before`, padded by the corner width). The Csatagép title plate is a whole background image too; its panel sides repeat one piston section (`round`) with the slice lines in the middle of the glowing tubes, so long build cards show a chain of pistons instead of a stretched one. The Ionia title plate is a whole background image too; its panel is deliberately asymmetric (blossom branches only in the top-left and bottom-right corner slices, so the slice widths differ per side), and its banner sides stretch a short band of the silk drapes so taller banners get longer drapes. The Bilgewater title plate is a whole background image as well; its banner side posts stretch a plain plank row below the rope (the cannon and rope stay in the top corner slice), so taller banners get a longer post. The Rúna title plate is a whole background image too; its label is a thin bar with a carved rune stone and floating shards at each end (end slices 80 px, the plain middle stretches; runes painted onto the end stones, a different pair per label: `runa-ui-label.png`, `-label-2.png` for the search label, `-label-3.png` for the role filter); the title plate was regenerated with empty, unlit pillar channels and the runes are drawn onto them in code; the lane button sides/top/bottom were cleaned of the generated runes and redrawn with the same 20 generated glyphs as the panel tablets (random orders), its panel sides are full-length rune tablets (pointed ends in the corner slices, the channel stretches) with two generated rune strips (`runa-ui-panel-runes-left/right.png`, 20 glyphs in different random orders) tiled on `::after` and faded at both ends by a mask, and its banner monolith sides repeat a band of the rune column (`stretch round`). The Noxus title plate is a whole background image too (castle wall with three war banners); its panel sides tile (`round`) one chain section (a link pair plus one bevel of the iron plate, seamed with matching ends), and its banner side pillars stretch the plain banner cloth below the crest. The crest on all the banners is the official Noxus crest silhouette, cut from the CommunityDragon profile icon 3368 ("Noxus Icon") and painted on as a dark woven mark (the generated emblem looked like another game's logo, so the banners were redrawn blank). The Égi title plate is a whole background image too; its label's small center star (`egi-ui-label-mid.png`) sits on the label `::before`; its panel image is the part below the side sphere plus its vertical mirror (the sphere itself pasted back unmirrored), so the side tile (`round`) ends match exactly; its banner is a composite (corner + one starry band tile + corner, cross-faded joins) whose top/bottom bands tile with `round`, and the side section around the inward V tip is mirrored so it tiles too (`round round`): taller banners get a zigzag with several tips. The Kerekerdő title plate is a whole background image too; its label end slices (300 px) are the left end of the chosen sketch and its mirror, with the vine running only along the bar edges; its panel is a composite (corner + one plain section + corner, the section end cross-faded into its own start) so every side tiles with `round`; the banner vine bands are not periodic, so their tile is a 45 px section plus its mirror image (mirror points at a trough and a crest of the top vine) and the right corner is the mirrored left corner: every repeat joins exactly, the vine never breaks. The Üresség title plate is a whole background image too (its left half mirrored onto the right, so it is symmetric); its label keeps two 165 px tendril ends and stretches the plain bar; its panel stretches the plain chitin bar, with the eye (`-top`) and spike (`-bot`) as separate crops; its banner tendril bands, like Kerekerdő, tile a section plus its mirror image (mirror points on the bands, right corner = mirrored left corner), so the tendrils never break. The Vérhold title plate is a whole background image too (torii gate). Its panel and banner tops are curved torii beams: instead of one column, the whole middle section of the beam stretches (`stretch`), so the curve stays smooth; under the blood-moon crop (`-top`) the beam was filled in from a plain column, and the banner lanterns (`-banner-lantern-l/r.png`) were erased from the base image and sit on `::before`, so the pillars can stretch. Its pointer (a kunai with a ribbon) is asymmetric, so `translateX` shifts it until the blade tip points at the wheel center. The Örökkévaló title plate is a whole background image too (gold plate with crystal wing blades); its panel sides tile (`stretch round`) a section of the gold-latticed crystal strip plus its vertical mirror (mirror point at the small side diamond), so long panels show several diamonds; its panel and banner top bars stretch their whole wavy middle section, the star, crown and small bottom crystals are separate crops with feathered side edges, and under them the bar is filled from a plain column that fades back into the original texture over about 30–50 px, so the join is not a hard line;
  - frames 6–21 share generic rules keyed on `html[data-decor="<family>"]`. The families are spikes, crystal, leaves, waves, rays and runes; `DECOR` in `themes.js` assigns them. Each frame sets `--decor-bg` and `--decor-icon` (an SVG mask);
  - the backgrounds were made with an image generator and saved as compressed JPEGs.
- Challenges (`CHALLENGES` in `script.js`): every frame starts locked.
  - The user marks each rolled build as Győzelem (win) or Vereség (loss) on the build card. Recording is permanent: one result per entry, no undo.
  - Only wins count, except `played: true` (the Hextech starter) and frame 21 (all other frames unlocked).
  - `checkUnlocks()` persists unlocks and queues the fullscreen unlock animation.
  - While a regional frame is locked, clicking it in the picker turns on a "challenge wheel" (`regionFrame`) that holds only that region's champions. It turns off when the frame unlocks.
- localStorage keys are all `lolSorsolo.*`: `history`, `favorites`, `frame`, `unlocked`, `games`, `regionWheel`, `lane`, `sound`, `volume`, `lang`, `ideas`.

## Verifying changes

There is no test suite. What has worked:

- **Build-logic simulation**:
  1. In a browser tab on the local server, fetch `script.js`.
  2. Replace the trailing `loadData();\n})();` with code that exposes internals: `window.__T = { buildsFor, makeFullBuild, LANES, BUILDS, get champions() { return champions; }, ready: loadData() }; })();`.
  3. Run it with `new Function(src)()`, then `await __T.ready`.
  4. Loop over every champion × lane × build and check the invariants: item counts per lane, no duplicate or conflicting items, Hubris and Heartsteel first, at least 2 builds per champion (`LANE_UNLOCKS` lanes excepted).
- **UI checks** in the browser preview, using the desktop, `mobile` (375 px) and narrow widths. Also check `document.documentElement.scrollWidth` against `clientWidth` for horizontal overflow; decorative pseudo-elements have caused it before, which is why wheel glows are `box-shadow`s.
- **Screenshots of a given theme**:
  1. Create a temporary `_frametest.html` that sets `lolSorsolo.frame`, `lolSorsolo.unlocked` and the other keys, then redirects to `/`.
  2. Load it with headless Edge (`msedge --headless=new --user-data-dir=<temp> --window-size=1400,1000 --virtual-time-budget=9000 --screenshot=...`). Headless Edge can't render narrower than about 500 px.
  3. Delete `_frametest.html` afterwards.
- The browser preview shares localStorage with the user's own tabs. Back up and restore the `lolSorsolo.*` keys around any test that writes them (history, games, unlocks, frame).

## Docs

`README.md` (Hungarian) documents the features and has a "Testreszabás" table mapping each kind of tweak to the constant that controls it. Update it when you add or change features.
