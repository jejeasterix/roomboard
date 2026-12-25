/**
 * OH49 : les solides 3D d'une session d'onglet (index par fichier, pose, dépliage, vue éclatée, pièces, patron, vue).
 * Sorti de `board-session.ts` ; la séance 3D, l'orbite et l'écriture des vues restent à la session.
 */
import { SNAPSHOT_MIME, type Bounds, type Change, type Command, type CoreDocument, type Model3dElement } from "../core/api";
import { type AssetStore } from "../core/asset-store";
import { screenToWorld } from "../engine/camera";
import { type Engine } from "../engine/engine";
import { type InputSample } from "../engine/input/sampler";
import { type ModelCamera } from "../engine/render/model-frames";
import { alignBox } from "../engine/tools/guides";
import type { ModelOrbit, PieceDrag } from "../engine/tools/model-orbit";
import type { Measure } from "../engine/text-layout";
import { type ImageTarget } from "../platform/image-import";
import { type ModelSessions } from "../platform/model-sessions";
import { snapshotSize, type ModelView, type ModelViewLoader } from "../platform/model-view";
import {
  canUnfold, clampExplode, clampPieceMove, clampUnfold, defaultSolid, dragToMove, EXPLODE_ON, EXPLODE_STEP, isExploded, isSpread, pickPiece, pieceCount, pieceNames, quatAxisAngle, quatMul, readSolidBlob, unitQuat, SOLID_FOV_DEG, solidFrame, viewBasis, withPiece, type Quat, type SolidPiece, type V3, solidGlb, solidNet, SOLID_BOX, SOLID_EDGE, UNFOLD_ONLY_NOTE, SOLID_LABELS, SOLID_NO_WEBGL, SOLID_SNAPSHOT_LONG_SIDE, type SolidKind, type SolidSpec,
} from "../engine/maths/solids";
import { addCenteredText, lineHeight } from "../engine/maths/kind";
import { PAGE_HEIGHT, PAGE_WIDTH } from "../engine/page";
import { poseModel3d } from "../platform/model3d-handlers";
import { MODEL3D_MIME } from "../platform/model3d-import";
import { showToast } from "../ui/toast";

export interface SessionSolidsDeps {
  readonly engine: Engine;
  readonly doc: CoreDocument;
  readonly assets: AssetStore;
  readonly stage: HTMLElement;
  readonly views: ModelViewLoader;
  readonly models: ModelSessions;
  readonly measure: Measure;
  readonly modelBox: (e: Model3dElement) => readonly [number, number];
  readonly selectedModel3d: () => Model3dElement | null;
  readonly markModel3d: () => void;
  /** Orbite ouverte de la session, lue à chaque appel. */
  readonly orbit: () => ModelOrbit | null;
  readonly openOrbit: (m: Model3dElement) => Promise<boolean>;
  readonly closeOrbit: () => void;
  readonly commitView: (id: string, v: ModelCamera) => Promise<void>;
  readonly stateOf: (id: string) => string;
  /** Session fermée, lu à chaque appel. */
  readonly disposed: () => boolean;
}

/** OH49 M14 : unités de page par centimètre, une page paysage de 1 920 unités valant 29,7 cm (A4) ; seule source d'échelle du patron. */
export const UNITS_PER_CM = PAGE_WIDTH / 29.7;
const UNFOLD_MS = 700;
const SOLID_NET_FAIL = "Le patron n'a pas pu être posé.";
const SOLID_NET_NOTICE = "Patron posé sur une page neuve : exportez en PDF et imprimez en taille réelle (100 %).";

export function createSessionSolids(deps: SessionSolidsDeps) {
  const { engine, doc, assets, stage, views, models, measure, modelBox, selectedModel3d, markModel3d, orbit, openOrbit, closeOrbit, commitView, stateOf, disposed } = deps;
  // OH49 (#3) : index des solides par fichier (adressé par empreinte, donc immuable) ; null : relief ordinaire. Rempli à
  // la pose et aux interrupteurs sans attente, sinon par la lecture du fichier, lancée au premier besoin.
  const solidIndex = new Map<string, SolidSpec | null>();
  const solidReads = new Set<string>();
  const readSolidAsset = (asset: string): void => {
    if (solidReads.has(asset) || disposed()) return;
    const blob = assets.get(asset);
    if (blob === undefined) return;
    solidReads.add(asset);
    // OH49 (relecture) : en-tête et bloc JSON seulement (`readSolidBlob`), jamais le fichier entier.
    void readSolidBlob(blob)
      .then(
        (spec) => void solidIndex.set(asset, spec),
        () => void solidIndex.set(asset, null),
      )
      .finally(() => {
        solidReads.delete(asset);
        if (!disposed() && solidIndex.get(asset) !== null) engine.refresh();
      });
  };
  // OJ39 : l'outil Sélection demande `solidOf` à chaque image d'un glisser ; la lecture de l'élément (un tableau de
  // 4 096 cases en rend autant au cœur) n'est refaite qu'à une nouvelle version du document ou pour un autre id.
  let solidAsset: { readonly id: string; readonly version: number; readonly asset: string | null } | null = null;
  const solidOf = (id: string): SolidSpec | null => {
    const version = doc.version();
    if (solidAsset === null || solidAsset.id !== id || solidAsset.version !== version) {
      const e = doc.element(id);
      solidAsset = { id, version, asset: e !== null && e.kind === "model3d" && e.model3d.format === "glb" ? e.model3d.asset : null };
    }
    const asset = solidAsset.asset;
    if (asset === null) return null;
    const known = solidIndex.get(asset);
    if (known !== undefined) return known;
    readSolidAsset(asset);
    return null;
  };
  const selectedSolid = (): { readonly id: string; readonly spec: SolidSpec } | null => {
    const m = selectedModel3d();
    const spec = m === null ? null : solidOf(m.id);
    return m === null || spec === null ? null : { id: m.id, spec };
  };
  // Lignée : id d'un solide écrit -> racine ; `lineageHead` : dernier id écrit de la racine (un Ctrl+Z n'y revient pas).
  const lineage = new Map<string, string>();
  const lineageHead = new Map<string, string>();
  const solidLineage = (id: string): string => lineage.get(id) ?? id;
  const solidBlob = (spec: SolidSpec): Blob => new Blob([solidGlb(spec) as Uint8Array<ArrayBuffer>], { type: MODEL3D_MIME.glb });
  const solidTarget: ImageTarget = {
    assets,
    page: () => engine.state().page,
    camera: () => engine.camera(),
    stageRect: () => stage.getBoundingClientRect(),
    measure: () => measure,
    textStyle: () => ({ color: "#000000", size: 36 }),
    alive: () => !disposed(),
    run: (cmd) => engine.run(cmd),
  };
  const viewRect = (): Bounds => {
    const r = stage.getBoundingClientRect();
    const [x0, y0] = screenToWorld(engine.camera(), 0, 0);
    const [x1, y1] = screenToWorld(engine.camera(), r.width, r.height);
    return { x0, y0, x1, y1 };
  };
  const usableView = async (): Promise<ModelView | null> => {
    try {
      const view = await views.load();
      return view.available() ? view : null;
    } catch {
      return null;
    }
  };
  const poseSolid = async (kind: SolidKind, at: readonly [number, number], magnet = true): Promise<string | null> => {
    if ((await usableView()) === null) {
      engine.report(SOLID_NO_WEBGL);
      return null;
    }
    const spec = defaultSolid(kind);
    const main = solidBlob(spec);
    solidIndex.set(await assets.put(main), spec);
    const id = await poseModel3d({ view: () => views.load(), readZip: async () => [] }, solidTarget, {
      main, name: `${SOLID_LABELS[kind]}.glb`, format: "glb", at, box: SOLID_BOX, longSide: SOLID_SNAPSHOT_LONG_SIDE,
      settle: (b) => alignBox({ doc, page: solidTarget.page, camera: solidTarget.camera, viewRect, alt: () => !magnet }, solidTarget.page(), b),
    });
    if (id === null || disposed()) return null;
    engine.setTool("select");
    engine.select([id]);
    return id;
  };
  /** OH49 M14 : remplace le solide choisi par `next` (fichier neuf, instantané à la vue courante), une étape, même rang,
   *  même place, même vue, nouvel id choisi. Changé d'ailleurs pendant l'attente : rien d'écrit. */
  const replaceSolid = async (next: SolidSpec): Promise<void> => {
    const sel = selectedSolid();
    const e = sel === null ? null : doc.element(sel.id);
    if (sel === null || e === null || e.kind !== "model3d") return;
    const base = stateOf(sel.id);
    const v: ModelCamera = { yaw: e.model3d.yaw, pitch: e.model3d.pitch };
    const name = `${SOLID_LABELS[next.kind]}.glb`;
    const main = solidBlob(next);
    const view = await usableView();
    let png: Blob | null = null;
    if (view !== null) {
      try {
        const loaded = await view.load({ format: "glb", name, main, files: new Map() });
        try {
          const [w, h] = modelBox(e);
          png = await view.snapshot(loaded, v, snapshotSize(w, h, SOLID_SNAPSHOT_LONG_SIDE));
        } finally {
          view.release(loaded);
        }
      } catch {
        png = null;
      }
    }
    if (png === null) {
      engine.report(SOLID_NO_WEBGL);
      return;
    }
    const asset = { id: await assets.put(main), name, mime: main.type, size: main.size };
    solidIndex.set(asset.id, next);
    const snapshot = { id: await assets.put(png), name: `${name}.png`, mime: SNAPSHOT_MIME, size: png.size };
    // Changé d'ailleurs pendant l'attente (annulation, suppression, autre geste) : rien d'écrit.
    if (disposed() || stateOf(sel.id) !== base) return;
    if (orbit()?.id === sel.id) closeOrbit();
    const fresh = engine.replaceElement(sel.id, {
      type: "AddModel3d", page: engine.state().page, asset, format: "glb", files: [], w: e.model3d.w, h: e.model3d.h,
      yaw: v.yaw, pitch: v.pitch, snapshot, matrix: e.transform,
    });
    if (fresh !== null) {
      const root = solidLineage(sel.id);
      lineage.set(fresh, root);
      lineageHead.set(root, fresh);
      engine.select([fresh]);
    }
  };
  const setSolidOption = async (key: "hidden" | "colored", on: boolean): Promise<void> => {
    const sel = selectedSolid();
    if (sel !== null && sel.spec[key] !== on) await replaceSolid({ ...sel.spec, [key]: on });
  };
  // OH49 M14 : dépliage. `shownUnfold` : aperçu montré, pas encore écrit ; `unfoldWanted` : dernier `t` demandé à l'écriture.
  const foldableSolid = (): { readonly id: string; readonly spec: SolidSpec } | null => {
    const sel = selectedSolid();
    if (sel === null) return null;
    if (canUnfold(sel.spec.kind)) return sel;
    engine.report(UNFOLD_ONLY_NOTE);
    return null;
  };
  let shownUnfold: number | null = null;
  let unfoldWanted: number | null = null;
  let unfoldRun: Promise<void> | null = null;
  let unfoldAnim = 0;
  const setSolidUnfold = (t: number): Promise<void> => {
    if (foldableSolid() === null) return Promise.resolve();
    ++unfoldAnim; // toute écriture (pas, réglette relâchée) arrête l'animation en cours : elle ne réécrit pas `to`
    unfoldWanted = clampUnfold(t);
    unfoldRun ??= (async () => {
      try {
        await Promise.resolve(); // les appuis du même instant sont fusionnés avant la première écriture
        while (unfoldWanted !== null && !disposed()) {
          const want = unfoldWanted;
          unfoldWanted = null;
          const sel = selectedSolid();
          if (sel === null || !canUnfold(sel.spec.kind)) continue;
          if ((sel.spec.unfold ?? 0) === want) {
            if (shownUnfold !== null && orbit()?.id === sel.id) models.unfold(sel.id, want); // retour à l'état écrit
          } else {
            if (want > 0) chosenPiece = null; // le dépliage retire la vue éclatée
            await replaceSolid(want > 0 ? withoutExplode({ ...sel.spec, unfold: want }) : { ...sel.spec, unfold: want });
          }
          shownUnfold = null;
        }
      } finally {
        unfoldRun = null;
        unfoldWanted = null;
      }
    })();
    return unfoldRun;
  };
  // Les aperçus passent un à un : deux ouvertures de la séance en même temps se remplaceraient l'une l'autre.
  let previewRun: Promise<void> = Promise.resolve();
  const showUnfold = async (): Promise<void> => {
    const m = selectedModel3d();
    if (m === null || shownUnfold === null || solidOf(m.id) === null) return;
    if (!(orbit()?.id === m.id && models.current() === m.id) && !(await openOrbit(m))) {
      engine.report(SOLID_NO_WEBGL);
      return;
    }
    if (shownUnfold !== null) models.unfold(m.id, shownUnfold);
  };
  const showPreview = (t: number): Promise<void> => {
    if (foldableSolid() === null) return Promise.resolve();
    shownUnfold = clampUnfold(t);
    previewRun = previewRun.then(showUnfold, showUnfold);
    return previewRun;
  };
  /** Réglette tenue : l'aperçu arrête l'animation en cours (elle ne saute plus sous le doigt, n'écrit plus `to`). */
  const previewSolidUnfold = (t: number): Promise<void> => {
    ++unfoldAnim;
    return showPreview(t);
  };
  /** Animation de forme (dépliage, écartement) de `from` à `to` en `UNFOLD_MS`, aperçus par `show`, puis l'écriture `finish` (une
   *  étape). Arrêtée sans écrire par une autre écriture de forme, un autre solide ou un retour en arrière. */
  const animateShape = async (sel: { readonly id: string }, from: number, to: number, show: (v: number) => Promise<void>, finish: () => Promise<void>): Promise<void> => {
    const mine = ++unfoldAnim;
    // L'animation garde sa lignée : un autre solide, ou un retour en arrière (Ctrl+Z vers un ancien id de la même
    // lignée), l'arrête sans écrire ; une écriture du même solide (nouvel id, même racine) ne l'arrête pas.
    const root = solidLineage(sel.id);
    lineageHead.set(root, sel.id);
    const stale = (): boolean => {
      const now = selectedSolid();
      return mine !== unfoldAnim || disposed() || now === null || solidLineage(now.id) !== root || now.id !== (lineageHead.get(root) ?? root);
    };
    const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || from === to) {
      await finish();
      return;
    }
    let last: Promise<void> = Promise.resolve();
    await new Promise<void>((done) => {
      let t0: number | null = null;
      const frame = (now: number): void => {
        t0 ??= now;
        const p = Math.min(1, (now - t0) / UNFOLD_MS);
        if (stale() || p >= 1) {
          done();
          return;
        }
        last = show(from + (to - from) * p * p * (3 - 2 * p));
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    await last;
    if (stale()) {
      if (mine === unfoldAnim) {
        shownUnfold = null; // arrêtée par un autre choix : aperçu oublié
        shownExplode = null;
      }
      return;
    }
    await finish();
  };
  const animateSolidUnfold = async (to: 0 | 1): Promise<void> => {
    const sel = foldableSolid();
    if (sel === null) return;
    await animateShape(sel, shownUnfold ?? sel.spec.unfold ?? 0, to, showPreview, () => setSolidUnfold(to));
  };

  // Vue éclatée : écartement et pièces. Même chemin que le dépliage : aperçu dans la séance (`reshape`), une écriture au relâché.
  /** Le solide sans vue éclatée (ni `explode` ni `pieces`). */
  const withoutExplode = (spec: SolidSpec): SolidSpec => {
    const { explode: _e, pieces: _p, ...rest } = spec;
    return rest;
  };
  /** Écartement `t` posé, dépliage retiré (exclusivité) ; `pieces` gardées (vide : champ absent). */
  const exploded = (spec: SolidSpec, t: number, pieces: readonly SolidPiece[] | undefined = spec.pieces): SolidSpec => {
    const { unfold: _u, pieces: _p, ...rest } = spec;
    return { ...rest, explode: clampExplode(t), ...(pieces !== undefined && pieces.length > 0 ? { pieces } : {}) };
  };
  let shownExplode: number | null = null;
  let shownPieces: readonly SolidPiece[] | null = null;
  /** Pièce choisie (index) pour la lignée `chosenFor` ; ce que fait le doigt ou la flèche : `pieceMode`. */
  let chosenPiece: number | null = null;
  let chosenFor = "";
  let pieceMode: "move" | "turn" = "move";
  /** Pièces demandées par des flèches pas encore écrites : un deuxième appui part d'elles, pas du document. */
  let pieceDraft: readonly SolidPiece[] | null = null;
  const explodedSolid = (): { readonly id: string; readonly spec: SolidSpec } | null => {
    const sel = selectedSolid();
    return sel !== null && isExploded(sel.spec) ? sel : null;
  };
  /** Écriture fusionnée : les demandes du même instant ne font qu'une écriture, la dernière valeur (comme `setSolidUnfold`). */
  const mergedWriter = <T,>(apply: (v: T) => Promise<void>, done: () => void = () => undefined): { write(v: T): Promise<void>; idle(): Promise<void> } => {
    let wanted: { readonly v: T } | null = null;
    let run: Promise<void> | null = null;
    return {
      write(v) {
        ++unfoldAnim;
        wanted = { v };
        run ??= (async () => {
          try {
            await Promise.resolve();
            while (wanted !== null && !disposed()) {
              const w = wanted.v;
              wanted = null;
              await apply(w);
            }
          } finally {
            run = null;
            wanted = null;
            shownExplode = null;
            shownPieces = null;
            done();
          }
        })();
        return run;
      },
      idle: () => run ?? Promise.resolve(),
    };
  };
  const sameSpec = (a: SolidSpec, b: SolidSpec): boolean => JSON.stringify(a) === JSON.stringify(b);
  /** Aperçu montré : la forme écrite, avec l'écartement et les pièces demandés ; la séance est ouverte au besoin. */
  const showShape = async (): Promise<void> => {
    const m = selectedModel3d();
    const base = m === null ? null : solidOf(m.id);
    if (m === null || base === null) return;
    const open = orbit()?.id === m.id && models.current() === m.id;
    if (shownExplode === null && shownPieces === null && !open) return;
    if (!open && !(await openOrbit(m))) {
      engine.report(SOLID_NO_WEBGL);
      return;
    }
    if (shownExplode === null && shownPieces === null) {
      models.reshape(m.id, base); // retour à l'état écrit
      return;
    }
    models.reshape(m.id, exploded(base, shownExplode ?? base.explode ?? 0, shownPieces ?? base.pieces));
    models.highlight(m.id, chosenPiece);
  };
  /** Un seul aperçu en attente : il rend la dernière demande, les pas intermédiaires ne sont jamais rendus (comme `showPreview`). */
  let shapeQueued = false;
  const runShape = (): Promise<void> => {
    shapeQueued = false;
    return showShape();
  };
  const queueShape = (): Promise<void> => {
    if (!shapeQueued) {
      shapeQueued = true;
      previewRun = previewRun.then(runShape, runShape);
    }
    return previewRun;
  };
  /** Pièce choisie surlignée dans la séance (ouverte au besoin) ; le surlignage suit le choix. */
  const showChosen = async (): Promise<void> => {
    const m = selectedModel3d();
    if (m === null || solidOf(m.id) === null) return;
    if (!(orbit()?.id === m.id && models.current() === m.id) && !(await openOrbit(m))) {
      engine.report(SOLID_NO_WEBGL);
      return;
    }
    models.highlight(m.id, chosenPiece);
  };
  const choose = (i: number | null, root: string): void => {
    chosenPiece = i;
    chosenFor = root;
    engine.refresh();
    void previewRun.then(showChosen, showChosen);
  };
  /** Après une écriture (la séance se ferme avec l'ancien id) : si une pièce est choisie, la séance est rouverte pour la montrer. */
  const keepChosen = async (): Promise<void> => {
    const sel = explodedSolid();
    if (sel !== null && chosenPiece !== null && chosenFor === solidLineage(sel.id)) await showChosen();
  };
  const explodeWriter = mergedWriter<number>(async (t) => {
    const sel = selectedSolid();
    if (sel === null) return;
    const next = exploded(sel.spec, t);
    if (sameSpec(sel.spec, next)) {
      if (orbit()?.id === sel.id) models.reshape(sel.id, sel.spec); // retour à l'état écrit
      return;
    }
    await replaceSolid(next);
    await keepChosen();
  });
  const setSolidExplode = (t: number): Promise<void> => explodeWriter.write(clampExplode(t));
  const showExplode = (t: number): Promise<void> => {
    shownExplode = clampExplode(t);
    return queueShape();
  };
  const previewSolidExplode = (t: number): Promise<void> => {
    ++unfoldAnim;
    return showExplode(t);
  };
  const closeExplode = async (): Promise<void> => {
    ++unfoldAnim;
    const sel = selectedSolid();
    shownExplode = null;
    shownPieces = null;
    chosenPiece = null;
    engine.refresh();
    if (sel === null) return;
    if (sel.spec.explode === undefined) {
      if (orbit()?.id === sel.id) models.reshape(sel.id, sel.spec); // rien d'écrit : la vue revient au solide écrit (pas d'aperçu fantôme)
      return;
    }
    await replaceSolid(withoutExplode(sel.spec));
  };
  /** Dernière bascule demandée : un deuxième appui pendant l'animation part d'elle, pas de l'état écrit (patron de `unfold-target`). */
  let explodeWanted: boolean | null = null;
  const explodeToggle = async (): Promise<void> => {
    const sel = selectedSolid();
    if (sel === null) return;
    const on = !(explodeWanted ?? isExploded(sel.spec));
    explodeWanted = on;
    try {
      if (!on) await animateShape(sel, shownExplode ?? sel.spec.explode ?? 0, 0, showExplode, closeExplode);
      else await animateShape(sel, shownExplode ?? sel.spec.explode ?? 0, EXPLODE_ON, showExplode, () => setSolidExplode(EXPLODE_ON));
    } finally {
      if (explodeWanted === on) explodeWanted = null;
    }
  };
  const explodeRequested = (): boolean | null => explodeWanted;
  let explodeAsked: number | null = null;
  const stepSolidExplode = (d: -1 | 1): Promise<void> => {
    const sel = selectedSolid();
    if (sel === null) return Promise.resolve();
    const from = explodeAsked ?? sel.spec.explode ?? 0;
    explodeAsked = clampExplode(Math.round((from + d * EXPLODE_STEP) * 1e4) / 1e4);
    return setSolidExplode(explodeAsked).finally(() => { explodeAsked = null; });
  };

  const piecesWriter = mergedWriter<readonly SolidPiece[]>(
    async (pieces) => {
      const sel = explodedSolid();
      if (sel === null) return;
      const next = exploded(sel.spec, sel.spec.explode ?? 0, pieces);
      if (sameSpec(sel.spec, next)) {
        if (orbit()?.id === sel.id) models.reshape(sel.id, sel.spec);
        return;
      }
      await replaceSolid(next);
      await keepChosen();
    },
    () => { pieceDraft = null; },
  );
  const pieceOf = (spec: SolidSpec, i: number): { move: V3; turn: Quat } => {
    const p = (pieceDraft ?? spec.pieces ?? []).find((q) => q.i === i);
    return { move: p?.move ?? [0, 0, 0], turn: p?.turn ?? [0, 0, 0, 1] };
  };
  const asV3 = (a: readonly number[]): V3 => [a[0] ?? 0, a[1] ?? 0, a[2] ?? 0];
  const asQuat = (a: readonly number[]): Quat => unitQuat(a) ?? [0, 0, 0, 1];
  const previewPiece = (i: number, move: readonly number[], turn: readonly number[]): Promise<void> => {
    const sel = explodedSolid();
    if (sel === null || i < 0 || i >= pieceCount(sel.spec.kind)) return Promise.resolve();
    ++unfoldAnim;
    shownPieces = withPiece(sel.spec.pieces, i, clampPieceMove(sel.spec, i, move), asQuat(turn));
    return queueShape();
  };
  /** Aperçu d'une pièce dont le déplacement est déjà borné (glissé) : un seul calcul des pièces par pas. */
  const previewClamped = (sel: { readonly spec: SolidSpec }, i: number, move: V3, turn: Quat): void => {
    ++unfoldAnim;
    shownPieces = withPiece(sel.spec.pieces, i, move, turn);
    void queueShape();
  };
  const movePiece = (i: number, move: readonly number[], turn: readonly number[]): Promise<void> => {
    const sel = explodedSolid();
    if (sel === null || i < 0 || i >= pieceCount(sel.spec.kind)) return Promise.resolve();
    return piecesWriter.write(withPiece(pieceDraft ?? sel.spec.pieces, i, clampPieceMove(sel.spec, i, move), asQuat(turn)));
  };
  const resetPieces = async (): Promise<void> => {
    const sel = explodedSolid();
    if (sel === null || (sel.spec.pieces ?? []).length === 0) return;
    pieceDraft = null;
    await piecesWriter.write([]);
  };
  const pieceChoice = (): { readonly piece: number | null; readonly name: string | null; readonly mode: "move" | "turn" } => {
    const sel = explodedSolid();
    const piece = sel !== null && chosenPiece !== null && chosenFor === solidLineage(sel.id) ? chosenPiece : null;
    return { piece, name: sel === null || piece === null ? null : (pieceNames(sel.spec.kind)[piece] ?? null), mode: pieceMode };
  };
  const nextPiece = async (): Promise<void> => {
    const sel = explodedSolid();
    if (sel === null) return;
    const now = pieceChoice().piece;
    choose(now === null ? 0 : (now + 1) % pieceCount(sel.spec.kind), solidLineage(sel.id));
    await previewRun;
  };
  const releasePiece = (): void => {
    if (chosenPiece === null) return;
    choose(null, chosenFor);
  };
  const setPieceMode = (mode: "move" | "turn"): void => {
    pieceMode = mode;
    engine.refresh();
  };
  const PIECE_KEY_STEP = 0.05;
  const PIECE_TURN = (15 * Math.PI) / 180;
  const PIECE_TURN_PER_PX = (0.5 * Math.PI) / 180;
  /** Flèches : la pièce choisie se déplace de 5 % du rayon (écran : droite, haut) ou tourne de 15° (comme le solide : → tourne vers la droite). */
  const pieceKey = (key: string): boolean => {
    if (key === "Escape") {
      if (pieceChoice().piece === null) return false;
      releasePiece();
      return true;
    }
    const sel = explodedSolid();
    const m = selectedModel3d();
    const i = pieceChoice().piece;
    const dir: Record<string, readonly [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    const d = dir[key];
    if (sel === null || m === null || i === null || d === undefined) return false;
    const { right, up } = viewBasis({ yaw: m.model3d.yaw, pitch: m.model3d.pitch });
    const cur = pieceOf(sel.spec, i);
    let move = cur.move;
    let turn = cur.turn;
    if (pieceMode === "move") {
      const k = PIECE_KEY_STEP * solidFrame(sel.spec).radius;
      const delta = [0, 1, 2].map((a) => (right[a]! * d[0] + up[a]! * d[1]) * k) as unknown as V3;
      move = clampPieceMove(sel.spec, i, [move[0] + delta[0], move[1] + delta[1], move[2] + delta[2]]);
    } else {
      // → tourne autour de la verticale de l'écran, ↓ autour de l'horizontale (même sens que le doigt)
      turn = d[0] !== 0 ? quatMul(quatAxisAngle(up, d[0] * PIECE_TURN), turn) : quatMul(quatAxisAngle(right, -d[1] * PIECE_TURN), turn);
    }
    pieceDraft = withPiece(pieceDraft ?? sel.spec.pieces, i, move, turn);
    void piecesWriter.write(pieceDraft);
    return true;
  };
  const pieceGrab = (at: { readonly x: number; readonly y: number }): PieceDrag | null => {
    const sel = explodedSolid();
    const m = selectedModel3d();
    if (sel === null || m === null) return null;
    // Rien d'écarté ni de déplacé : le doigt fait tourner le solide (aucune pièce prise).
    if (!isSpread(sel.spec)) return null;
    const [w, h] = modelBox(m);
    const cam: ModelCamera = { yaw: m.model3d.yaw, pitch: m.model3d.pitch };
    const aspect = w / h;
    const i = pickPiece(sel.spec, cam, aspect, SOLID_FOV_DEG, at);
    if (i === null) return null;
    choose(i, solidLineage(sel.id));
    const spec0 = sel.spec;
    const mode = pieceMode;
    const { right, up } = viewBasis(cam);
    let { move, turn } = pieceOf(spec0, i);
    let touched = false;
    return {
      move(fx, fy, px, py) {
        if (mode === "move") {
          const delta = dragToMove(spec0, cam, aspect, fx, fy);
          move = clampPieceMove(spec0, i, [move[0] + delta[0], move[1] + delta[1], move[2] + delta[2]]);
        } else {
          turn = quatMul(quatAxisAngle(up, px * PIECE_TURN_PER_PX), quatMul(quatAxisAngle(right, py * PIECE_TURN_PER_PX), turn));
        }
        touched = true;
        previewClamped(sel, i, move, turn);
      },
      commit() {
        shownPieces = null;
        if (touched) void movePiece(i, move, turn);
        else void queueShape();
      },
      cancel() {
        shownPieces = null;
        void queueShape();
      },
    };
  };
  const solidIdle = async (): Promise<void> => {
    for (let n = 0; n < 4; n++) await Promise.all([explodeWriter.idle(), piecesWriter.idle(), unfoldRun ?? undefined, previewRun]);
  };
  const solidNetPage = (tabs: boolean): boolean => {
    const sel = foldableSolid();
    const net = sel === null ? null : solidNet(sel.spec, tabs);
    if (net === null) return false;
    const frag = doc.extract(engine.state().page, []);
    try {
      const fp = frag.pageIds()[0];
      if (fp === undefined) { engine.report(SOLID_NET_FAIL); return false; }
      const add = (cmd: Command): Change => frag.apply(cmd);
      add({ type: "SetPageMode", page: fp, mode: "landscape" });
      const u = UNITS_PER_CM;
      const legendTop = net.h * u + 24;
      const top = Math.max(24, ((frag.page(fp)?.height ?? PAGE_HEIGHT) - legendTop - lineHeight(24)) / 2);
      const ox = (PAGE_WIDTH - net.w * u) / 2;
      const at = (x: number, y: number): readonly [number, number] => [ox + x * u, top + y * u];
      const ids: string[] = [];
      const line = (pts: ReadonlyArray<readonly [number, number]>, dashed: boolean): void => {
        const a = pts[0]!;
        const z = pts[pts.length - 1]!;
        const inner = pts.slice(1, -1).flat();
        const id = add({
          type: "AddShape", page: fp, shape: "line", x0: a[0], y0: a[1], x1: z[0], y1: z[1], style: { color: SOLID_EDGE, width: 2 }, fill: null,
          ...(inner.length > 0 ? { points: inner } : {}), ...(dashed ? { look: { strokeStyle: "dashed" as const } } : {}),
        }).ids[0];
        if (id !== undefined) ids.push(id);
      };
      for (const g of net.cut) line([at(g[0], g[1]), at(g[2], g[3])], false);
      for (const g of net.fold) line([at(g[0], g[1]), at(g[2], g[3])], true);
      // Une languette = une seule ligne de quatre points (pied, deux bouts, pied) : trois traits enchaînés.
      for (let i = 0; i + 2 < net.tabs.length; i += 3) {
        const [a, b, c] = [net.tabs[i]!, net.tabs[i + 1]!, net.tabs[i + 2]!];
        line([at(a[0], a[1]), at(a[2], a[3]), at(b[2], b[3]), at(c[2], c[3])], false);
      }
      const legend = addCenteredText(add, fp, PAGE_WIDTH / 2, top + legendTop, net.label, 24, SOLID_EDGE, measure);
      if (legend !== null) ids.push(legend);
      add({ type: "Group", ids });
      const change = engine.insertPages(frag);
      const page = change?.pages[0];
      if (change === null || page === undefined) { engine.report(SOLID_NET_FAIL); return false; }
      engine.showPage(page);
      showToast({ text: SOLID_NET_NOTICE });
      return true;
    } catch {
      engine.report(SOLID_NET_FAIL);
      return false;
    } finally {
      frag.free();
    }
  };
  /** OH49 (relecture) : dernière vue demandée par solide, pas encore rendue ; un seul rendu à la fois par solide. Les
   *  appuis arrivés pendant un rendu sont fusionnés : le suivant rend la dernière (une étape par rendu écrit). */
  const solidViewsWanted = new Map<string, ModelCamera>();
  const solidViewsBusy = new Set<string>();
  const viewSolid = async (id: string, v: ModelCamera): Promise<void> => {
    solidViewsWanted.set(id, v);
    if (solidViewsBusy.has(id)) return;
    solidViewsBusy.add(id);
    try {
      for (let next = solidViewsWanted.get(id); next !== undefined && !disposed(); next = solidViewsWanted.get(id)) {
        solidViewsWanted.delete(id);
        await renderSolidView(id, next);
      }
    } finally {
      solidViewsBusy.delete(id);
      solidViewsWanted.delete(id);
    }
  };
  /** OH49 (#7, #10) : vue `v` du solide `id` et son instantané, une étape (patron de « Vue initiale »). */
  const renderSolidView = async (id: string, v: ModelCamera): Promise<void> => {
    const e = doc.element(id);
    if (e === null || e.kind !== "model3d" || solidOf(id) === null) return;
    if (e.model3d.yaw === v.yaw && e.model3d.pitch === v.pitch && e.model3d.snapshot !== null) return;
    if (orbit()?.id === id) closeOrbit();
    if (!(await models.open(id, v))) {
      engine.report(SOLID_NO_WEBGL);
      markModel3d();
      return;
    }
    await commitView(id, v);
    if (orbit()?.id !== id && models.current() === id) models.close();
  };
  const solidFront = (): void => {
    const s = selectedSolid();
    if (s !== null) void viewSolid(s.id, { yaw: 0, pitch: 0 });
  };
  const orbitSolid = async (id: string, _first: readonly InputSample[]): Promise<void> => {
    const m = selectedModel3d();
    if (m === null || m.id !== id || solidOf(id) === null || orbit()?.id === id) return;
    closeOrbit();
    if (!(await openOrbit(m))) engine.report(SOLID_NO_WEBGL);
  };
  return {
    solidOf,
    selectedSolid,
    solidLineage,
    poseSolid,
    setSolidOption,
    setSolidUnfold,
    previewSolidUnfold,
    animateSolidUnfold,
    setSolidExplode,
    previewSolidExplode,
    explodeToggle,
    explodeRequested,
    stepSolidExplode,
    pieceChoice,
    nextPiece,
    releasePiece,
    setPieceMode,
    previewPiece,
    movePiece,
    resetPieces,
    pieceKey,
    pieceGrab,
    solidIdle,
    solidNetPage,
    solidFront,
    viewSolid,
    orbitSolid,
  };
}
