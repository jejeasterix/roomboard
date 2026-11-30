// OH13 (C8 S6, régression) : la boîte relit `flags` une fois par vignette (≈ 124 fois) à chaque écriture, dans le temps
// du pot mesuré. `engine.state()` n'est pas un accesseur : il recalcule tout l'état, ids des éléments relus depuis le
// Wasm compris (profil : 212 ms sur 6 écritures d'une page de 300 traits). `flags` prend donc la page et la version de
// l'état déjà émis et ne relit la vue de page que si l'une ou l'autre change (patron de `zone-marks.ts`).
import { describe, expect, it } from "vitest";
import type { PageView } from "../core/api";
import { newLoupe } from "../covers/loupe";
import { createCoverHost, type CoverBoard } from "./cover-host";

function countingBoard() {
  const calls = { state: 0, page: 0 };
  let view = { id: "p1", width: 1920, height: 1080, background: "#ffffff", backdrop: null, grid: null, mode: "infinite" } as unknown as PageView;
  const board = {
    engine: {
      state: () => {
        calls.state++;
        return { page: "p1", version: 7 };
      },
      camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
      writeCover: () => true,
    },
    doc: {
      page: (id: string) => {
        calls.page++;
        return id === "p1" ? view : null;
      },
    },
    stage: { clientWidth: 800, clientHeight: 600 },
  } as unknown as CoverBoard;
  return {
    board,
    calls,
    setView: (patch: Partial<PageView>) => {
      view = { ...view, ...patch };
    },
  };
}

describe("cover-host : flags sans relecture par vignette", () => {
  it("124 vignettes relues pour une même écriture : aucun recalcul de l'état du moteur, une seule vue de page", () => {
    const { board, calls } = countingBoard();
    const host = createCoverHost();
    for (let k = 0; k < 124; k++) host.flags(board, { page: "p1", version: 7 });
    expect(calls.state).toBe(0);
    expect(calls.page).toBe(1);
  });

  it("relit la vue quand la version ou la page change : le rideau posé, puis une autre page", () => {
    const { board, calls, setView } = countingBoard();
    const host = createCoverHost();
    expect(host.flags(board, { page: "p1", version: 7 }).curtain).toBe(false);
    setView({ curtain: { top: 0.5, bottom: null, left: null, right: null } });
    expect(host.flags(board, { page: "p1", version: 8 }).curtain).toBe(true);
    expect(host.flags(board, { page: "p2", version: 8 }).curtain).toBe(false);
    expect(calls.page).toBe(3);
    expect(calls.state).toBe(0);
  });

  it("la loupe reste lue à chaque appel (séance, hors document) : posée sans écriture, la vignette s'appuie", () => {
    const { board, calls } = countingBoard();
    const host = createCoverHost();
    expect(host.flags(board, { page: "p1", version: 7 }).magnifier).toBe(false);
    host.of(board).setLoupe(newLoupe(800, 600));
    expect(host.flags(board, { page: "p1", version: 7 }).magnifier).toBe(true);
    expect(calls.page).toBe(1);
  });
});
