/** Commandes des barres du solide, de l'objet 3D et du média : la session active au moment du geste (sorties d'`App.tsx`). */
import { createSignal, type Accessor } from "solid-js";
import { specOf, type BoardSession } from "../app/board-session";
import type { Workspace } from "../app/workspace";
import { solidUsdz } from "../engine/maths/usdz";
import { openAr } from "../platform/ar-view";
import { NO_WEBGL_MESSAGE } from "../platform/model3d-import";
import { MODEL3D_FAILED_MESSAGE } from "../platform/model-sessions";
import type { MediaControls } from "./MediaBar";
import type { Model3dControls } from "./Model3dBar";
import type { SolidControls } from "./SolidBar";
import { createUnfoldTarget } from "./unfold-target";

export function createBarControls(deps: {
  readonly ws: Workspace;
  readonly selectedMedia: () => ReturnType<BoardSession["selectedMedia"]>;
  readonly selectedSolid: () => ReturnType<BoardSession["selectedSolid"]>;
  readonly mediaTick: Accessor<void>;
}) {
  const { ws, selectedMedia, selectedSolid, mediaTick } = deps;
  const unfoldTarget = createUnfoldTarget();
  /** Clé de la cible de dépliage : onglet actif + racine du solide choisi (l'id change à chaque écriture, la racine non). */
  const unfoldKey = (): string | null => {
    const s = selectedSolid();
    return s === null ? null : `${ws.tabs.active()?.id ?? ""}\u0000${ws.active().board.solidLineage(s.id)}`;
  };
  /** Dernière bascule de la vue éclatée demandée, pas terminée : le bouton la montre tout de suite (comme `unfoldTarget`). */
  const [explodeAsk, setExplodeAsk] = createSignal<boolean | null>(null);
  const solidControls: SolidControls = {
    toggleHidden: () => { const s = ws.active().board.selectedSolid(); if (s) void ws.active().board.setSolidOption("hidden", !s.spec.hidden); },
    toggleColored: () => { const s = ws.active().board.selectedSolid(); if (s) void ws.active().board.setSolidOption("colored", !s.spec.colored); },
    front: () => ws.active().board.solidFront(),
    unfold: (to) => { const k = unfoldKey(); if (k !== null) void unfoldTarget.track(k, to, ws.active().board.animateSolidUnfold(to)); },
    requested: () => { const k = unfoldKey(); return k === null ? null : unfoldTarget.current(k); },
    previewUnfold: (t) => { void ws.active().board.previewSolidUnfold(t); },
    commitUnfold: (t) => { const k = unfoldKey(); if (k !== null) void unfoldTarget.track(k, t, ws.active().board.setSolidUnfold(t)); },
    stepUnfold: (d) => { const s = ws.active().board.selectedSolid(); const k = unfoldKey(); if (s && k !== null) void unfoldTarget.step(k, s.spec.unfold ?? 0, d, (t) => ws.active().board.setSolidUnfold(t)); },
    netPage: (tabs) => { ws.active().board.solidNetPage(tabs); },
    explodeToggle: () => {
      const b = ws.active().board;
      const done = b.explodeToggle();
      setExplodeAsk(b.explodeRequested());
      void done.finally(() => setExplodeAsk(b.explodeRequested()));
    },
    explodeRequested: () => explodeAsk(),
    previewExplode: (t) => { void ws.active().board.previewSolidExplode(t); },
    commitExplode: (t) => { void ws.active().board.setSolidExplode(t); },
    stepExplode: (d) => { void ws.active().board.stepSolidExplode(d); },
    nextPiece: () => { void ws.active().board.nextPiece(); },
    releasePiece: () => { ws.active().board.releasePiece(); },
    setPieceMode: (m) => { ws.active().board.setPieceMode(m); },
    resetPieces: () => { void ws.active().board.resetPieces(); },
    ar: () => { const s = ws.active().board.selectedSolid(); if (s) openAr(solidUsdz(s.spec)); },
  };
  /** Pièce choisie de la vue éclatée, relue avec le solide (la séance réémet son état quand le choix change). */
  const pieceChoice = () => {
    selectedSolid();
    return ws.active().board.pieceChoice();
  };
  /** M14 : « Languettes » est un réglage de séance (jamais écrit dans le solide), gardé hors du panneau qui se remonte. */
  const [solidTabs, setSolidTabs] = createSignal(true);
  /** Commandes de la barre 3D : toujours sur la session active et l'objet sélectionné au moment du geste. */
  const model3dControls: Model3dControls = {
    status: () => {
      const b = ws.active().board;
      const m = b.selectedModel3d();
      return m === null ? "instantane" : b.modelState(m.id);
    },
    message: () => {
      const s = model3dControls.status();
      return s === "sans-webgl" ? NO_WEBGL_MESSAGE : s === "echec" ? MODEL3D_FAILED_MESSAGE : null;
    },
    toggle: () => void ws.active().board.toggleOrbit(),
    reset: () => void ws.active().board.resetModelView(),
  };
  /** Commandes de la barre du média (C14, M22) : toujours sur la session active et le média sélectionné au moment du geste. */
  const mediaControls: MediaControls = {
    status: () => {
      mediaTick();
      const m = selectedMedia();
      return m === null ? "poster" : (ws.active().board.mediaState(m.id)?.status ?? "poster");
    },
    time: () => {
      mediaTick();
      const m = selectedMedia();
      return m === null ? 0 : (ws.active().board.mediaState(m.id)?.time ?? 0);
    },
    toggle: () => {
      const m = selectedMedia();
      if (m !== null) void ws.active().board.media.toggle(m.id, specOf(m.media));
    },
    seek: (t) => {
      const m = selectedMedia();
      if (m !== null) void ws.active().board.media.seek(m.id, t, specOf(m.media));
    },
    set: (settings) => {
      const m = selectedMedia();
      if (m === null) return "aucun média sélectionné";
      const b = ws.active().board;
      return b.engine.run({ type: "SetMedia", id: m.id, ...settings }) === null ? (b.engine.state().error ?? "réglage refusé") : null;
    },
  };
  return { solidControls, pieceChoice, solidTabs, setSolidTabs, model3dControls, mediaControls };
}
