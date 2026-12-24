/** Lecture du texte d'une image ou de la page (OI77) et cache de l'image d'origine (sortis d'`App.tsx`). */
import { createSignal, onCleanup, type Accessor } from "solid-js";
import type { TabSession, Workspace } from "../app/workspace";
import type { EngineState } from "../engine/engine";
import type { DeviceSettings } from "../device-settings";
import { basculeCaches, cachesDeLecture } from "../reconnaissance/cache";
import { createReconnaissance, type SourceLue } from "../app/reconnaitre-texte";
import { lancerLecture, type DepsPageLue } from "../app/page-lue";
import { chargerImageLue } from "../app/image-lue";
import { decodeImage, kindOfMime } from "../platform/image-import";
import { isActivityOrWebAssetName } from "../activities/asset-names";
import { showNotice } from "./toast";

export function createReadingHost(deps: {
  readonly ws: Workspace;
  readonly state: Accessor<EngineState>;
  readonly optionSettings: DeviceSettings;
  readonly bindScanReader: ((read: () => boolean) => void) | undefined;
}) {
  const { ws, state, optionSettings, bindScanReader } = deps;
  const chargerElement = async (tab: TabSession, id: string): Promise<SourceLue | null> => {
    const el = tab.board.doc.element(id);
    if (el?.kind !== "image") return null;
    const s = await chargerImageLue(tab.board.engine.state().page, el.image, el.transform, { assets: tab.assets, decode: (b, k) => decodeImage(b, k) });
    return s === null ? null : { ...s, idImage: id, transformImage: el.transform };
  };
  /** OI77 (D16) : cache de l'image d'origine : couleur du fond de la page lue ; rang juste au-dessus de l'image (0 pour le fond). */
  const caches = (tab: TabSession) => ({
    fond: (page: string) => tab.board.doc.page(page)?.background ?? "#ffffff",
    rang: (page: string, id: string | null) => (id === null ? 0 : tab.board.doc.elementIds(page).indexOf(id) + 1),
  });
  /** OI77 (D16) : cache ou montre l'image d'origine de la page montrée, en une étape d'annulation. */
  const toggleSourceCover = (): void => {
    const tab = ws.active();
    const c = cachesDeLecture(tab.board.doc, tab.board.engine.state().page);
    if (c !== null) tab.board.engine.runAll([basculeCaches(c)]);
  };
  /** OI77 (D8) : ce qu'il faut pour lire la page montrée de l'onglet actif (son fond, puis ses images). */
  const pageALire = (tab: TabSession): DepsPageLue => {
    const page = tab.board.engine.state().page;
    return {
      page,
      backdrop: tab.board.doc.page(page)?.backdrop ?? null,
      imageIds: tab.board.doc.elementIdsOfKind(page, "image").filter((id) => tab.board.doc.element(id)?.kind === "image"),
      // OI69 : même critère que les cadres web (`visible`, board-session) : le nom de l'asset de l'image.
      estWeb: (id) => {
        const el = tab.board.doc.element(id);
        const name = tab.board.doc.asset(el?.kind === "image" ? el.image.asset : "")?.name ?? "";
        return el?.kind === "image" && isActivityOrWebAssetName(name);
      },
      rendrePdf: (asset, index, scale, w, h) => ws.pdfPageBitmap(tab, asset, index, scale, w, h) as Promise<SourceLue["image"] | null>,
      decoderFond: async (asset) => {
        const blob = tab.assets.get(asset);
        return blob === undefined ? null : (await decodeImage(blob, kindOfMime(blob.type) ?? "png")).bitmap;
      },
      chargerImage: (id) => chargerElement(tab, id),
    };
  };
  /** OI77 (D11) : bouton, raccourci et action de la barre d'objet : l'image sélectionnée seule, sinon la page montrée. */
  // OJ7 : parcours de la page gardé par (document, page, version) : un glisser republie l'état à chaque pas sans changer
  // le document ; sans cette mémoire, chaque pas relisait tous les éléments de la page (oh29, 200 éléments).
  let coverMemo: { doc: unknown; page: string; version: number; value: "shown" | "hidden" | null } | null = null;
  const sourceCoverState = (): "shown" | "hidden" | null => {
    if ((state().selection?.length ?? 0) === 0) return null; // la barre d'objet n'existe que pour une sélection
    // L'état publié (`state()`) et non `engine.state()`, qui recalcule tout l'état du moteur (bornes de la sélection
    // comprises) : appelé à chaque pas d'un glisser, il coûtait ~13 ms par pas sur 200 éléments (oh29, OJ7).
    const s = state();
    const doc = ws.active().board.doc;
    if (coverMemo !== null && coverMemo.doc === doc && coverMemo.page === s.page && coverMemo.version === s.version) return coverMemo.value;
    const c = cachesDeLecture(doc, s.page);
    const value = c === null ? null : c.visible ? "shown" : "hidden";
    coverMemo = { doc, page: s.page, version: s.version, value };
    return value;
  };
  const recognizeText = (): void => void lancerLecture(reco, state().selectionImage ?? null, () => ws.active(), pageALire);
  // OI77 (D6 à D11, D15) : lecture du texte d'une image ; `lireTexte` n'est chargé qu'au premier clic.
  const reco = createReconnaissance({
    lire: async (image, langue, o) => (await import("../reconnaissance/lire")).lireTexte(image, langue, o),
    langue: () => optionSettings.textLanguage(),
    // L'onglet est pris au lancement : changer ou fermer l'onglet pendant la lecture ne déplace pas la pose.
    cible: () => {
      const tab = ws.active();
      return {
        engine: tab.board.engine,
        couleur: () => tab.board.engine.textStyle().color,
        vivant: () => ws.tabs.list().some((t) => t.session === tab),
        charger: (id) => chargerElement(tab, id),
        matrice: (id) => tab.board.doc.element(id)?.transform ?? null,
        cache: caches(tab),
      };
    },
    say: (text) => showNotice(text),
  });
  // OI77 (D12) : la page montrée (jamais la sélection d'un autre onglet) est lue à l'ouverture d'un scan choisi « modifiable ».
  bindScanReader?.(() => {
    if (reco.etat().enCours) return false; // une autre lecture tourne : celle-ci ne partirait pas
    void lancerLecture(reco, null, () => ws.active(), pageALire);
    return true;
  });
  const [lecture, setLecture] = createSignal(reco.etat());
  onCleanup(reco.onChange(() => setLecture(reco.etat())));
  return { recognizeText, toggleSourceCover, sourceCoverState, reco, lecture };
}
