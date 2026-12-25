/** Panneaux de la grille et de l'image : séance liée au moteur figé à l'ouverture (sortis d'`App.tsx`). */
import { untrack, type Accessor, type JSX, type Setter } from "solid-js";
import type { BoardSession } from "../app/board-session";
import type { Workspace } from "../app/workspace";
import type { Change, Command, GridView, ImageData } from "../core/api";
import { stampOf } from "../app/my-backgrounds";
import type { EngineState } from "../engine/engine";
import { draftOf, GRID_KIND_LABELS, gridScaleOf, toGrid, withKind } from "../grid-edit";
import { GRID_SAVED_MESSAGE, type BackgroundsUi } from "./BackgroundsWindow";
import { GridPanel } from "./GridPanel";
import { ImagePanel, type FondPanel } from "./ImagePanel";
import type { Panel } from "./App";

export function createGridPanels(deps: {
  readonly ws: Workspace;
  readonly setPanel: Setter<Panel | null>;
  /** Les props de l'App, lues à l'usage (réactivité). */
  readonly props: { readonly backgrounds?: BackgroundsUi };
}) {
  const { ws, setPanel, props } = deps;
  /** personnalisation-1b (Q21) : grille du brouillon et couleur de la page montrée vers « Mes fonds » ; rien dans le document. */
  const saveGridAsBackground = async (b: BoardSession, grid: GridView): Promise<void> => {
    const ui = props.backgrounds;
    if (ui === undefined) return;
    const kind = grid.levels[0]?.kind ?? "";
    const label = Object.hasOwn(GRID_KIND_LABELS, kind) ? GRID_KIND_LABELS[kind as keyof typeof GRID_KIND_LABELS] : "personnalisée";
    const color = b.doc.page(b.engine.state().page)?.background ?? "#ffffff";
    try {
      await ui.mine.addSource({ color, grid, image: null }, `Grille ${label} — ${stampOf(ui.now())}`, "grid");
      await ws.say(GRID_SAVED_MESSAGE, "info");
    } catch (e) {
      await ws.say(e instanceof Error ? e.message : String(e));
    }
  };

  /** OG69 (G4) : dernière grille utilisée (appliquée, ou cachée par le bouton Grille), donnée à une page sans grille ; au
   *  départ, la grille neuve du Créateur (carreaux de 40). Mémoire de la fenêtre, commune aux onglets.
   *  OT37 (25/12) : renverse G4 et G5 pour ce bouton. Il montre ou cache la grille, sans la retirer ni toucher à l'aimant. */
  let lastGrid = toGrid(withKind(draftOf(null), "squares")) as GridView;
  const toggleGrid = (): void => {
    const b = ws.active().board;
    const page = b.engine.state().page;
    const cur = b.doc.page(page)?.grid ?? null;
    if (cur?.visible === true) lastGrid = cur; // jamais la grille cachée d'« Aimant »
    b.engine.run({ type: "SetGrid", page, grid: cur === null ? { ...lastGrid, visible: true, snap: false } : { ...cur, visible: !cur.visible } });
  };
  /** Séance de la grille (E8, CR3) : moteur `b` figé à l'ouverture (jamais `ws.active()` au rappel : chaque onglet a son
   *  moteur) ; le démontage de `GridPanel` coupe l'aperçu sur ce moteur-là. */
  const gridPanelFor = (b: BoardSession): JSX.Element => {
    // OG72 : échelle de la page montrée, lue une fois à l'ouverture (le panneau se ferme si la page ou la version
    // changent). OH62 : les autres pages reçoivent la grille convertie à la leur par le cœur (`from`).
    const scale = gridScaleOf(b.doc.page(b.engine.state().page));
    return (
    <GridPanel
      initial={b.doc.page(b.engine.state().page)?.grid ?? null}
      preview={(g) => b.engine.previewGrid(g)}
      endPreview={() => b.engine.endGridPreview()}
      apply={(grid) => {
        const page = b.engine.state().page;
        const before = b.doc.page(page)?.grid ?? null;
        // Refus du cœur : message dans #etat et rendu au panneau, resté ouvert, aperçu gardé (PC1, CR6).
        if (b.engine.run({ type: "SetGrid", page, grid }) === null) {
          return b.engine.state().error ?? "grille refusée";
        }
        lastGrid = grid ?? before ?? lastGrid;
        setPanel(null);
        return null;
      }}
      applyTo={(grid, target) => {
        // OG72 (G10) : une seule commande, une seule étape ; couleur et fond de chaque page gardés.
        const page = b.engine.state().page;
        const before = b.doc.page(page)?.grid ?? null;
        const pages = target === "all" ? b.doc.pageIds() : [page];
        // « Toutes les pages » vaut aussi pour celles ajoutées ensuite (un cahier entier) : `newPages` dans les deux cas.
        if (b.engine.run({ type: "ApplyGrid", pages, grid, newPages: true, from: page }) === null) {
          return b.engine.state().error ?? "grille refusée";
        }
        lastGrid = grid ?? before ?? lastGrid;
        setPanel(null);
        return null;
      }}
      scale={scale}
      tooFine={(g) => b.engine.gridTooFine(g)}
      onView={(cb) => b.engine.onCamera((c) => cb(c.zoom))}
      cancel={() => setPanel(null)}
      zone={(t) => {
        setPanel(null);
        if (t !== null) b.engine.setZoneTemplate(t);
        b.engine.setTool("grid-zone");
      }}
      saveAsBackground={props.backgrounds === undefined ? undefined : (grid) => void saveGridAsBackground(b, grid)}
    />
    );
  };
  return { toggleGrid, gridPanelFor };
}

export function createImagePanelHost(deps: {
  readonly state: Accessor<EngineState>;
  readonly imageStart: Accessor<"crop" | "background" | null>;
  readonly setPanel: Setter<Panel | null>;
}) {
  const { state, imageStart, setPanel } = deps;
  /** Séance de retouche du moteur `b` (figé à l'ouverture, comme la grille) ; démontée : séance fermée. */
  const imagePanelFor = (b: BoardSession, id: string): JSX.Element => {
    const edit = b.engine.editImage(id);
    if (edit === null) return null;
    const image = (): ImageData | null => {
      state();
      const el = b.doc.element(id);
      return el?.kind === "image" ? el.image : null;
    };
    // OJ83 : le détourage de l'onglet, lié à cette image et à la page montrée à l'ouverture (le panneau se ferme si elle change).
    // Lu sans suivre l'état : relire `state()` ici remonterait le panneau (et fermerait la séance) à chaque état publié.
    const page = untrack(state).page;
    const run = (c: Command): Change | null => edit.keep(() => b.engine.run(c));
    // Une séance sans détourage (faux des essais d'avant OJ83) : pas de section « Fond ».
    const d = b.detourage as BoardSession["detourage"] | undefined;
    const fond: FondPanel | undefined =
      d === undefined
        ? undefined
        : {
            retirer: () => void d.retirerFond(id, page, run),
            peindre: (t) => void d.peindre(id, page, t, run),
            arreter: () => d.arreter(),
            // L'état et la phrase du contrôleur d'onglet ne valent que pour l'image de son dernier calcul.
            etat: () => (d.cible() === id ? d.etat() : ""),
            message: () => (d.cible() === id ? d.message() : null),
            occupe: () => d.cible() === id && d.occupe(),
            onChange: (cb) => d.onChange(cb),
          };
    return <ImagePanel image={image} version={() => state().version} tick={state} edit={edit} {...(fond === undefined ? {} : { fond })} {...(imageStart() !== null ? { start: imageStart()! } : {})} close={() => setPanel(null)} />;
  };
  return imagePanelFor;
}
