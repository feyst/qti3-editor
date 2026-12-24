# graphic/ — shared basis of the graphic interactions (step 3b)

Owner of this map: the 3b work. Spec: `docs/ontwerpen/03-interactie-editors/3b/definitief/grafisch.md`
(section 2 is this map). Everything here is shared with step 4 (area mapping).

## Files

| File              | What                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `geometry.ts`     | Pure functions, no DOM. Areas in pixels of the picture as it stands in the item.                                                                  |
| `canvas.ts`       | `createAreaCanvas`: the picture with a pen (DOM and SVG, no React, no i18n instance).                                                             |
| `texts-canvas.ts` | `GRAPHIC_CANVAS_TEXTS`: English source texts, keys `editor.graphic.*`. Spread it into the editor resources (`apps/web/src/shell/editorTexts.ts`). |
| `index.ts`        | Re-exports all three.                                                                                                                             |

CSS: `apps/web/src/app.css` under `/* graphic canvas */`, tokens only. Tests: `packages/editor/test/graphic/`.

## geometry.ts

- `Area { shape: 'rect'|'circle'|'ellipse'|'poly'|'default'; unit: 'px'|'pct'; points: Pt[]; r?; rx?; ry? }`.
  `rect`: `points` = [top-left, bottom-right]; `circle`: `points` = [centre] + `r`; `ellipse`: centre + `rx`, `ry`;
  `poly`: vertices, not closed (at least 3); `default`: nothing. **Always pixels**; `unit` only says how `coords` is written.
- `parseCoords(shape, coords, width, height) → Area | null` (null = does not fit, COORDS-01);
  `serializeCoords(area, width, height) → string` (whole pixels or whole percent, poly closed, default `0,0,100%,100%`);
  `snapToPercent(area, w, h)` (the area as it comes back from the item when written in percent).
- `hit(area, x, y)`, `first(areas, x, y)` / `firstIndex` (first in document order wins), `interior(area, size?)`, `bounds(area, size?)`.
- Drawing: `areaFromPoints(points)` (1 = circle r 30, 2 = rect, 3+ = poly), `rectArea`, `circleArea`, `ellipseArea`,
  `polyArea`, `defaultArea`, `defaultPlaceholder(w, h)`.
- Editing: `pointsOf(area)` (rect 2, circle 2, ellipse 3, poly n), `movePoint(area, index, to)`, `translate(area, dx, dy, size)`,
  `resize(area, dx, dy)` (`null` for a free shape), `convertShape(area, to, size?)` (2.6), `roundToPoly`.
- Scaling: `scaleAll(areas, kx, ky, extraPoints?) → { areas, points, circlesToPoly }` (2.8), `scaleRadius(r, kx, ky)`.
- Order: `sortByPosition(items: { area }[])` (section 5, whole picture last), `describeShape(area) → { key, params }`.

## canvas.ts

```ts
const canvas = createAreaCanvas(panelElement, options); // options: CanvasOptions
canvas.update(state); // CanvasState, every time the model changes
canvas.focus();
canvas.startPen(areaId | null); // F2 / pen button of a row
canvas.getView();
canvas.getPen();
canvas.destroy();
canvas.stage; // the role="application" element (focus target)
```

`CanvasState`: `image {src, alt, width, height}`, `areas: CanvasArea[]` (`id`, `area`, `name?`, `placed?` (false = not drawn
yet; only a single placeholder is shown), `correct?` (hotspot, green), `number?` (graphic order), `correctPoint?`
(select point, position object: cross), `scoring?` (select point: dotted green)), `kind?: 'areas' | 'select-point' |
'position-object'`, `selectedId?` (applied when it differs from the last value passed), `pairs?` (lines between areas),
`pieces?` (labels on areas, graphic gap match).

`CanvasOptions` callbacks (the soort-forks implement these):

| Callback                                    | When                                                                                                                                                                                                                                                                         | What the host does                                                                                                                                                                                                                                    |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `onDraw({ area, targetId, correctPoint? })` | a drawing is finished (Enter, rubber band, closed free shape, double click)                                                                                                                                                                                                  | puts it where grafisch.md 2.5 says (target row, else first not drawn row, else a new row), selects it, focuses the name of the row. `targetId` is the row F2 started on. `correctPoint` is set for select point (the first point / the double click). |
| `onChange({ id, area?, correctPoint? })`    | an area or its correct point was moved, resized or a point edited (one call per key press / mouse gesture)                                                                                                                                                                   | writes it as one transaction. A moved area carries its `correctPoint` along (already computed).                                                                                                                                                       |
| `onSelect(id \| null)`                      | key 1–9, a click on an area, Esc/F2 flow                                                                                                                                                                                                                                     | keep the row selection in step (pass `selectedId` back in `update`).                                                                                                                                                                                  |
| `onDelete(id)`                              | Delete on a chosen area                                                                                                                                                                                                                                                      | removes the row (with Undo), refuses the last one with a reason.                                                                                                                                                                                      |
| `onCommand(command, payload?)`              | keys the host owns: `correct-point` (T, or a click on the stage for position object; `payload.x/y/areaId`), `mark-correct` (Ctrl+Enter), `row-up`/`row-down` (Alt+Shift+↑/↓), `to-row` (Enter, F2, Esc in area), `to-atom` (Esc with nothing chosen), `row-menu` (Shift+F10) | does what the row does                                                                                                                                                                                                                                |
| `announce(text)`                            | pen events                                                                                                                                                                                                                                                                   | the one `role=status` (R6)                                                                                                                                                                                                                            |
| `onView(view)` / `view`                     | step, snap, grid, zoom changed / initial values                                                                                                                                                                                                                              | optional: keep them per object                                                                                                                                                                                                                        |

Pen states (`stage.dataset.mode`): `free`, `draw`, `area`, `point`. Texts go through `options.t` with keys
`editor.graphic.canvas.*` and `editor.graphic.shape.*`. Mouse: pointer events on the svg; a click on the stage always
focuses it (R8). A preview of a running gesture is drawn, but the host only hears the end of it.

## Panel framework (3b, `panel.ts`, `areas.ts`, `hotspot.ts`)

Everything the six graphic kinds share. A kind is a `GraphicSpec` plus a kind object; `hotspot.ts` is the
worked example (copy its structure). The frame is the generic `interaction` node (block atom, `xml`, `key`,
`editor`) with `ownEvents: true` on the kind: the page leaves every event inside the frame to the panel.

### What a new kind does

1. `registerKind({ element, id, inline: false, ownEvents: true, create, dialog, declare, summary, render, tryIt?, firstControl: '.qe-gx-prompt' })`;
   `render: (host, ctx) => renderGraphic(spec, host, ctx)`. Add `import './graphic/<kind>'` to `interactions/index.ts`
   and `attachMenu('<id>', areaMenu(choice, withKey))` (the row menu, `hotspot.ts`).
2. `create(responseIdentifier, args)`: build the interaction with `pictureElement(pictureArgs(args))` and one
   placeholder row (`addRow(readModel(base, choice))`). `dialog(args)` returns `pictureDialog(kindId, args)` while
   `args` lack `src` or `alt`: the insert command then opens the picture dialog (`DialogRequest` kind
   `graphicImage`, `apps/web/src/shell/GraphicImageDialog.tsx`) and repeats the command with the picture. Nothing is
   inserted before.
3. `GraphicSpec` (`panel.ts`):
   - `choice`: `qti-hotspot-choice` or `qti-associable-hotspot` (`CHOICE_OF` maps interaction to area element);
   - `canvasKind`: `areas` | `select-point` | `position-object`; `canvasArea(api,row,i)` and `canvasExtra(api)` add
     what the picture shows (green when correct, numbers of the key, pairs, pieces);
   - `rowKey`: the key button of a row (`label`, `text`, `pressed`, `toggle`, `answerOffer`); without it rows have none;
   - `keyAfter(after, key, before)`: what the key becomes when areas are added, removed or moved;
   - `section(host, api)`: a part under the rows (the grid of graphic associate and graphic gap match); it is drawn on
     every render, so reuse its DOM; `footer(host, api)` adds footer items;
   - `noWholePicture`: graphic gap match (HOT-01); `defaultOrder`: the write order when the author did not choose
     (`listed` for hotspot, `position` for graphic order; `editor.order` holds the choice).
4. `PanelApi` (what hooks get): `ctx`, `model` (`GraphicModel`: `xml`, `rows`, `image`), `order`, `selected`,
   `commit(model, extra?)` (one transaction; `extra` is an `EditChange` for key, state, announce, focus),
   `select(id)`, `say(text)`, `offer(id, wanted)`, `rowName(row)` (names in messages, E2), `focusRow(id, control?)`.
5. The XML of a kind is only touched through `areas.ts` (below), so every gesture keeps areas, order and
   `data-qte-not-drawn` in step. Declaration and key go through the generic `declare` / `declaredKey` /
   `syncDeclaration` of `itemBridge.ts` (the key lives in the node, like 3a).

### `areas.ts` (pure, tested in `test/graphic/areas.test.ts`)

`readModel(xml, choice)` · `writeModel(model, order)` · `addRow` · `removeRow` (null for the last) · `moveRow`
(`whole picture` stays last) · `duplicateRow` · `setName` · `setArea` · `setShape` · `setUnit` ·
`placeDrawing(model, area, targetId)` (grafisch.md 2.5: chosen row, else first not drawn, else a new row) ·
`resizePicture(model, width, height, scale, extraPoints)` (2.8; returns `circlesToPoly`, `outside`, scaled
`points`) · `withImage` / `readImage` (`img`, `picture` and `object`) · `freeAreaId` · `unnamed` / `notDrawn`
(AUTH-09, AUTH-14). Rows keep every attribute they do not own (`match-max`, `template-identifier`, ...) and
coordinates that do not fit their shape (`row.raw`) until the author draws again.

`graphic.setPicture` (`commands.ts`, a page command) changes the picture or its size of the object at `pos`;
`registerPictureScaler(element, { points(node), apply(node, points) })` lets a kind scale what lives outside the
areas (select point: its correct points; position object: the place of the object).

### Selection, Properties, tests

- The chosen area is UI state in `selection.ts` (`selectedArea(frame)`, `subscribeSelectedArea`): it never makes the
  item changed. Properties' `This area` reads it.
- Properties: `apps/web/src/shell/interactionProps/graphicShared.tsx` has `useGraphic`, `AreaSection`,
  `PictureSection`, `LookSection`, `MoreSection`, `ReadingOrderSection`; `graphicHotspot.tsx` composes them.
  Register the panel in `PANELS` and `ACCESSIBILITY` of `interactionProps/index.tsx`. Every control has an id in
  `controls.ts` (`graphic.*`) and a UI-to-XML test (`graphicHotspot.test.tsx` is the pattern).
- Insert: one line in `gallery.ts` (`insert('<kind id>')`), the menu item in `menus.ts` and `Shell.tsx`,
  the key `menu.insert.question.<id>` in `packages/ui` `common.json`.
- Try it: `kind.tryIt` (`TryItSpec`, see `hotspot.ts`); the score is `scoreItem` (RP engine), never your own.
- e2e: one step in `apps/web/e2e/walkthrough-graphic.spec.ts`, the only e2e for graphic questions (picture as a
  file, pen with keys and mouse, the key, points, export, Try it, the Citolab column). Rows, menus and XML go in
  vitest. Run with `E2E_PORT=<free port> E2E_OUT=<own dir>`.
