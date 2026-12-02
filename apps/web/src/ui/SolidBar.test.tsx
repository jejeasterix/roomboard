// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultSolid, type SolidKind, type SolidSpec } from "../engine/maths/solids";
import { SolidBar } from "./SolidBar";

afterEach(cleanup);

function setup(kind: SolidKind = "cube", over: Partial<SolidSpec> = {}, pieceChoice: { piece?: number | null; name?: string | null; mode?: "move" | "turn" } = {}) {
  const controls = {
    toggleHidden: vi.fn(), toggleColored: vi.fn(), front: vi.fn(), unfold: vi.fn(), previewUnfold: vi.fn(), commitUnfold: vi.fn(), stepUnfold: vi.fn(), netPage: vi.fn(), requested: vi.fn<() => number | null>(() => null), explodeRequested: vi.fn<() => boolean | null>(() => null),
    explodeToggle: vi.fn(), previewExplode: vi.fn(), commitExplode: vi.fn(), stepExplode: vi.fn(), nextPiece: vi.fn(), releasePiece: vi.fn(), setPieceMode: vi.fn(), resetPieces: vi.fn(),
  };
  const spec: SolidSpec = { ...defaultSolid(kind), ...over };
  const choice: { piece: number | null; name: string | null; mode: "move" | "turn" } = { piece: null, name: null, mode: "move", ...pieceChoice };
  const r = render(() => <SolidBar spec={spec} controls={controls} piece={() => choice} />);
  const q = (k: string): HTMLButtonElement => r.container.querySelector<HTMLButtonElement>(`[data-solid="${k}"]`)!;
  return { ...r, controls, q };
}

describe("OH49 SolidBar (#8, #10, #14)", () => {
  it("OH49 cube : ligne de comptage « 6 faces · 12 arêtes · 8 sommets »", () => {
    const a = setup("cube");
    expect(a.container.querySelector('[data-solid="count"]')!.textContent).toBe("6 faces · 12 arêtes · 8 sommets");
  });
  it("OH49 sphère : aucune ligne chiffrée", () => {
    const a = setup("sphere");
    expect(a.container.querySelector('[data-solid="count"]')).toBeNull();
    expect(a.container.textContent).not.toMatch(/\d/);
  });
  it("OH49 trois boutons, aria-pressed suit la fiche, chaque clic appelle son contrôle", () => {
    const a = setup("cube", { hidden: true, colored: false });
    expect([a.q("hidden").textContent, a.q("colored").textContent, a.q("front").textContent]).toEqual(["Arêtes cachées", "Couleur des faces", "Revenir de face"]);
    expect([a.q("hidden").getAttribute("aria-pressed"), a.q("colored").getAttribute("aria-pressed")]).toEqual(["true", "false"]);
    fireEvent.click(a.q("hidden"));
    fireEvent.click(a.q("colored"));
    fireEvent.click(a.q("front"));
    expect([a.controls.toggleHidden, a.controls.toggleColored, a.controls.front].map((f) => f.mock.calls.length)).toEqual([1, 1, 1]);
  });
  it("OH49 M14 Prisme : « Déplier » grisé, phrase « Seuls le cube et le pavé se déplient. »", () => {
    const a = setup("prism");
    expect(a.q("unfold").disabled).toBe(true);
    expect(a.container.querySelector('[data-solid="unfold-note"]')!.textContent).toBe("Seuls le cube et le pavé se déplient.");
    const b = setup("cube");
    expect(b.q("unfold").disabled).toBe(false);
    expect(b.container.querySelector('[data-solid="unfold-note"]')).toBeNull();
  });
  it("OH49 M14 cube replié : « Déplier » actif appelle unfold(1) ; déplié (unfold 1) : « Replier » appelle unfold(0), réglette à 100", () => {
    const a = setup("cube");
    expect(a.q("unfold").textContent).toBe("Déplier");
    fireEvent.click(a.q("unfold"));
    expect(a.controls.unfold).toHaveBeenCalledWith(1);
    const b = setup("cuboid", { unfold: 1 });
    expect(b.q("unfold").textContent).toBe("Replier");
    expect((b.q("unfold-range") as unknown as HTMLInputElement).value).toBe("100");
    fireEvent.click(b.q("unfold"));
    expect(b.controls.unfold).toHaveBeenCalledWith(0);
  });
  it("OH49 M14 deux D rapides : le second replie (la dernière demande, pas le réglage écrit encore replié)", () => {
    const a = setup("cube");
    fireEvent.click(a.q("unfold"));
    a.controls.requested.mockReturnValue(1); // la demande de dépliage n'est pas encore écrite : spec.unfold reste 0
    fireEvent.click(a.q("unfold"));
    expect(a.controls.unfold.mock.calls).toEqual([[1], [0]]);
  });
  it("OH49 M14 réglette : input → previewUnfold(0,5), change → commitUnfold(0,5) une fois", () => {
    const a = setup("cube");
    const r = a.q("unfold-range") as unknown as HTMLInputElement;
    r.value = "50";
    fireEvent.input(r);
    expect(a.controls.previewUnfold).toHaveBeenCalledWith(0.5);
    expect(a.controls.commitUnfold).not.toHaveBeenCalled();
    fireEvent.change(r);
    expect(a.controls.commitUnfold.mock.calls).toEqual([[0.5]]);
  });
  it("OH49 M14 clavier dans le panneau : D → unfold(1) puis unfold(0) ; → → ← → stepUnfold(1, 1, −1) ; touches arrêtées (stopPropagation), réglette comprise", () => {
    const a = setup("cube");
    const seen = vi.fn();
    a.container.addEventListener("keydown", seen);
    const press = (el: Element, key: string): boolean => fireEvent.keyDown(el, { key, bubbles: true });
    press(a.q("front"), "d");
    const b = setup("cube", { unfold: 1 });
    press(b.q("front"), "D");
    expect(a.controls.unfold).toHaveBeenCalledWith(1);
    expect(b.controls.unfold).toHaveBeenCalledWith(0);
    const win = vi.fn();
    window.addEventListener("keydown", win);
    press(a.q("front"), "ArrowRight");
    press(a.q("front"), "ArrowRight");
    press(a.q("unfold-range"), "ArrowLeft");
    expect(a.controls.stepUnfold.mock.calls).toEqual([[1], [1], [-1]]);
    expect(win).not.toHaveBeenCalled();
    window.removeEventListener("keydown", win);
  });
  it("OH49 M14 touche tenue (répétition) : D et flèches arrêtées sans être traitées deux fois, réglette au pas de 5 %", () => {
    const a = setup("cube");
    const win = vi.fn();
    window.addEventListener("keydown", win);
    for (const key of ["d", "ArrowLeft", "ArrowRight"]) {
      const notPrevented = fireEvent.keyDown(a.q("front"), { key, repeat: true, bubbles: true, cancelable: true });
      expect(notPrevented).toBe(false);
    }
    expect(a.controls.unfold).not.toHaveBeenCalled();
    expect(a.controls.stepUnfold).not.toHaveBeenCalled();
    expect(win).not.toHaveBeenCalled();
    window.removeEventListener("keydown", win);
    expect(a.q("unfold-range").getAttribute("step")).toBe("5");
  });
  it("OH49 M14 prisme : D et flèches sans effet, touches laissées passer", () => {
    const a = setup("prism");
    const win = vi.fn();
    window.addEventListener("keydown", win);
    fireEvent.keyDown(a.q("front"), { key: "d", bubbles: true });
    fireEvent.keyDown(a.q("front"), { key: "ArrowRight", bubbles: true });
    expect(a.controls.unfold).not.toHaveBeenCalled();
    expect(a.controls.stepUnfold).not.toHaveBeenCalled();
    expect(win).toHaveBeenCalledTimes(2);
    window.removeEventListener("keydown", win);
  });
  it("OH49 M14 Languettes allumé par défaut ; « Patron à imprimer » appelle netPage(true), puis netPage(false) une fois éteint", () => {
    const a = setup("cube");
    expect(a.q("tabs").getAttribute("aria-pressed")).toBe("true");
    expect(a.q("net").textContent).toBe("Patron à imprimer");
    fireEvent.click(a.q("net"));
    fireEvent.click(a.q("tabs"));
    expect(a.q("tabs").getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(a.q("net"));
    expect(a.controls.netPage.mock.calls).toEqual([[true], [false]]);
  });
  it("OH49 boutons larges d'au moins 48 px, et jamais « 3D » à l'écran", () => {
    const a = setup("cone");
    expect(a.container.querySelector("[data-solid-bar]")!.classList.contains("rb-solidbar")).toBe(true);
    expect(a.container.textContent).not.toMatch(/3D|Modèle/);
  });
  it("OH49 clavier : après Entrée sur un bouton, le panneau redessiné rend le focus au même bouton", () => {
    const a = setup("cube");
    a.q("colored").focus();
    fireEvent.click(a.q("colored"), { detail: 0 });
    cleanup(); // le panneau est refait (le solide est remplacé) : focus perdu au `body`
    expect(document.activeElement).toBe(document.body);
    const b = setup("cube");
    expect(document.activeElement).toBe(b.q("colored"));
  });
  it("OH49 M14 clavier : après D dans le panneau, le panneau redessiné rend le focus à la même commande", () => {
    const a = setup("cube");
    a.q("hidden").focus();
    fireEvent.keyDown(a.q("hidden"), { key: "d", bubbles: true });
    cleanup();
    const b = setup("cube");
    expect(document.activeElement).toBe(b.q("hidden"));
  });
  it("OH49 au doigt : aucun focus pris au redessin", () => {
    const a = setup("cube");
    fireEvent.click(a.q("colored"), { detail: 1 });
    cleanup();
    const b = setup("cube");
    expect(document.activeElement).not.toBe(b.q("colored"));
  });
});

describe("Vue éclatée : panneau du solide", () => {
  const SEVEN: SolidKind[] = ["cube", "cuboid", "prism", "pyramid", "cylinder", "cone", "sphere"];
  it("« Vue éclatée » pour les sept solides : bascule aria-pressed, icône, touche E annoncée, clic = explodeToggle", () => {
    for (const kind of SEVEN) {
      const a = setup(kind);
      expect(a.q("explode").textContent, kind).toBe("Vue éclatée");
      expect(a.q("explode").disabled).toBe(false);
      expect(a.q("explode").getAttribute("aria-pressed")).toBe("false");
      expect(a.q("explode").getAttribute("aria-keyshortcuts")).toBe("E");
      expect(a.q("explode").querySelector("[data-icon]")).not.toBeNull();
      fireEvent.click(a.q("explode"));
      expect(a.controls.explodeToggle).toHaveBeenCalledTimes(1);
      cleanup();
    }
    expect(setup("cube", { explode: 0 }).q("explode").getAttribute("aria-pressed")).toBe("true");
  });
  it("éteinte : ni réglette, ni groupe, ni « Pièce suivante » ; allumée à 0 : tout paraît", () => {
    const off = setup("cube");
    for (const k of ["explode-range", "piece-move", "piece-turn", "piece-next", "pieces-reset"]) expect(off.q(k), k).toBeNull();
    cleanup();
    const on = setup("cube", { explode: 0 });
    for (const k of ["explode-range", "piece-move", "piece-turn", "piece-next", "pieces-reset"]) expect(on.q(k), k).not.toBeNull();
    expect((on.q("explode-range") as unknown as HTMLInputElement).value).toBe("0");
  });
  it("réglette « Écartement » 0 à 100 % : input → previewExplode, change → commitExplode une fois", () => {
    const a = setup("sphere", { explode: 0.3 });
    const r = a.q("explode-range") as unknown as HTMLInputElement;
    expect([r.min, r.max, r.value, r.getAttribute("aria-label")]).toEqual(["0", "100", "30", "Écartement"]);
    r.value = "80";
    fireEvent.input(r);
    expect(a.controls.previewExplode).toHaveBeenCalledWith(0.8);
    expect(a.controls.commitExplode).not.toHaveBeenCalled();
    fireEvent.change(r);
    expect(a.controls.commitExplode.mock.calls).toEqual([[0.8]]);
  });
  it("flèches sur la réglette d'écartement : un pas d'écartement (jamais de dépliage), la touche est arrêtée ; tenue : un seul pas", () => {
    const a = setup("cube", { explode: 0.5 });
    const r = a.q("explode-range");
    const taken = [fireEvent.keyDown(r, { key: "ArrowRight", bubbles: true }), fireEvent.keyDown(r, { key: "ArrowLeft", bubbles: true }), fireEvent.keyDown(r, { key: "ArrowRight", bubbles: true, repeat: true })];
    expect(taken).toEqual([false, false, false]); // preventDefault : la page ne tourne pas, la réglette native ne bouge pas
    expect(a.controls.stepExplode.mock.calls).toEqual([[1], [-1]]);
    expect(a.controls.stepUnfold).not.toHaveBeenCalled();
  });
  it("groupe « Déplacer | Tourner » : aria-pressed suit le mode, un clic change de mode", () => {
    const a = setup("cone", { explode: 0.5 }, { mode: "turn" });
    expect(a.q("piece-move").getAttribute("aria-pressed")).toBe("false");
    expect(a.q("piece-turn").getAttribute("aria-pressed")).toBe("true");
    expect([a.q("piece-move").textContent, a.q("piece-turn").textContent]).toEqual(["Déplacer", "Tourner"]);
    expect(a.q("piece-move").closest('[role="group"]')).toBe(a.q("piece-turn").closest('[role="group"]'));
    fireEvent.click(a.q("piece-move"));
    expect(a.controls.setPieceMode).toHaveBeenCalledWith("move");
    fireEvent.click(a.q("piece-turn"));
    expect(a.controls.setPieceMode).toHaveBeenCalledWith("turn");
  });
  it("« Pièce suivante » (P) annonce le nom dans une zone aria-live ; Échap relâche la pièce choisie", () => {
    const a = setup("cube", { explode: 0.5 }, { piece: 2, name: "Dessus" });
    expect(a.q("piece-next").textContent).toBe("Pièce suivante");
    const live = a.container.querySelector('[data-solid="piece-name"]')!;
    expect(live.getAttribute("aria-live")).toBe("polite");
    expect(live.textContent).toContain("Dessus");
    fireEvent.click(a.q("piece-next"));
    fireEvent.keyDown(a.q("front"), { key: "p", bubbles: true });
    expect(a.controls.nextPiece).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(a.q("front"), { key: "Escape", bubbles: true });
    expect(a.controls.releasePiece).toHaveBeenCalledTimes(1);
    cleanup();
    const none = setup("cube", { explode: 0.5 });
    fireEvent.keyDown(none.q("front"), { key: "Escape", bubbles: true });
    expect(none.controls.releasePiece).not.toHaveBeenCalled();
    expect(none.container.querySelector('[data-solid="piece-name"]')!.textContent).not.toContain("Dessus");
  });
  it("touche E : bascule ; « Remettre en place » grisé sans pièce bougée, actif avec", () => {
    const a = setup("pyramid", { explode: 0.5 });
    fireEvent.keyDown(a.q("front"), { key: "e", bubbles: true });
    expect(a.controls.explodeToggle).toHaveBeenCalledTimes(1);
    expect(a.q("pieces-reset").disabled).toBe(true);
    cleanup();
    const b = setup("pyramid", { explode: 0.5, pieces: [{ i: 1, move: [0.1, 0, 0], turn: [0, 0, 0, 1] }] });
    expect(b.q("pieces-reset").disabled).toBe(false);
    fireEvent.click(b.q("pieces-reset"));
    expect(b.controls.resetPieces).toHaveBeenCalledTimes(1);
    expect(b.q("pieces-reset").textContent).toBe("Remettre en place");
  });
  it("la note « Seuls le cube et le pavé se déplient » reste pour le dépliage", () => {
    const a = setup("sphere", { explode: 0.5 });
    expect(a.container.querySelector('[data-solid="unfold-note"]')!.textContent).toBe("Seuls le cube et le pavé se déplient.");
  });
  it("vue éclatée : le groupe du dépliage est masqué, pour les sept solides ; pour déplier, on éteint d'abord", () => {
    for (const kind of ["cube", "cuboid", "prism", "pyramid", "cylinder", "cone", "sphere"] as const) {
      const on = setup(kind, { explode: 0.5 });
      for (const k of ["unfold", "unfold-range", "tabs", "net"]) expect(on.q(k), `${kind} ${k}`).toBeNull();
      cleanup();
    }
    const off = setup("cube");
    for (const k of ["unfold", "unfold-range", "tabs", "net"]) expect(off.q(k), k).not.toBeNull();
  });
  it("vue éclatée : D et ← → du panneau ne dépliant rien, la touche est laissée passer ; la réglette garde ses pas", () => {
    for (const kind of ["cube", "cuboid", "sphere"] as const) {
      const a = setup(kind, { explode: 0.5 });
      const taken = ["d", "D", "ArrowLeft", "ArrowRight"].map((key) => fireEvent.keyDown(a.q("front"), { key, bubbles: true }));
      expect(taken, kind).toEqual([true, true, true, true]); // rien n'est pris : la page les reçoit (pièce choisie)
      expect(a.controls.unfold).not.toHaveBeenCalled();
      expect(a.controls.stepUnfold).not.toHaveBeenCalled();
      fireEvent.keyDown(a.q("explode-range"), { key: "ArrowRight", bubbles: true });
      expect(a.controls.stepExplode).toHaveBeenCalledWith(1);
      cleanup();
    }
  });
  it("« Vue éclatée » : l'état affiché suit la dernière demande, pas l'état écrit", () => {
    const a = setup("cube");
    expect(a.q("explode").getAttribute("aria-pressed")).toBe("false");
    cleanup();
    const b = setup("cube");
    b.controls.explodeRequested.mockReturnValue(true);
    cleanup();
    const spec = { ...defaultSolid("cube") };
    const asked = render(() => <SolidBar spec={spec} controls={{ ...b.controls, explodeRequested: () => true }} />);
    expect(asked.container.querySelector('[data-solid="explode"]')!.getAttribute("aria-pressed")).toBe("true");
  });
});

describe("OJ10 SolidBar : Voir en réalité augmentée", () => {
  const withAr = (supported: boolean, ar: boolean) => {
    const proto = Object.getPrototypeOf(document.createElement("a").relList) as DOMTokenList;
    const spy = vi.spyOn(proto, "supports").mockImplementation((t: string) => supported && t === "ar");
    const a = setup("cube");
    cleanup();
    const controls = { ...a.controls, ...(ar ? { ar: vi.fn() } : {}) };
    const r = render(() => <SolidBar spec={defaultSolid("cube")} controls={controls} />);
    return { r, controls, spy, btn: r.container.querySelector<HTMLButtonElement>('[data-solid="ar"]') };
  };
  afterEach(() => vi.restoreAllMocks());
  it("présent, libellé exact, quand controls.ar existe et supports('ar') est vrai ; un clic appelle ar une fois", () => {
    const { btn, controls } = withAr(true, true);
    expect(btn).not.toBeNull();
    expect(btn!.textContent).toBe("Voir en réalité augmentée");
    expect(btn!.textContent).not.toMatch(/USDZ|Quick Look/i);
    fireEvent.click(btn!);
    expect((controls as { ar: ReturnType<typeof vi.fn> }).ar).toHaveBeenCalledTimes(1);
  });
  it("absent quand supports('ar') est faux", () => expect(withAr(false, true).btn).toBeNull());
  it("absent quand controls.ar manque", () => expect(withAr(true, false).btn).toBeNull());
  it("au clavier : un vrai <button>, atteint par focus() (Entrée native ; Espace est pris par le déplacement du tableau), même classe que « Revenir de face »", () => {
    const { btn, r } = withAr(true, true);
    expect(btn!.tagName).toBe("BUTTON");
    btn!.focus();
    expect(document.activeElement).toBe(btn);
    expect(btn!.className).toBe(r.container.querySelector<HTMLButtonElement>('[data-solid="front"]')!.className);
  });
});
