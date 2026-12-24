// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ImageData, ImageParams } from "../core/api";
import type { ImageEdit } from "../engine/tools/image-edit";
import { draftOf, filterThumb, ImagePanel, pixelParams } from "./ImagePanel";

afterEach(cleanup);
const A = "ab".repeat(32);
function fakeEdit(pick: string | null = "#ffffff") {
  let mode: "idle" | "crop" | "pick" = "idle";
  const edit = {
    id: "i",
    preview: vi.fn(),
    pick: vi.fn(async () => pick),
    pickPoint: vi.fn(async () => (pick === null ? null : { color: pick, x: 3, y: 4 })),
    startCrop: vi.fn(() => (mode = "crop")),
    finishCrop: vi.fn(() => ((mode = "idle"), true)),
    geometry: vi.fn((_p: ImageParams) => true),
    commit: vi.fn(() => true),
    restore: vi.fn(() => true),
    mode: () => mode,
    keepsDraft: vi.fn((_v: number) => false),
    keep: (w: () => null) => w(),
    close: vi.fn(),
    thumbnail: vi.fn((_size: number): globalThis.ImageData | null => null),
  } satisfies ImageEdit;
  return edit;
}
function setup(initial: ImageData = { asset: A, w: 200, h: 150 }, edit = fakeEdit(), start?: "crop" | "background") {
  const [image, setImage] = createSignal<ImageData | null>(initial);
  const [version, setVersion] = createSignal(0);
  const [tick, setTick] = createSignal(0);
  const close = vi.fn();
  const r = render(() => <ImagePanel image={image} version={() => (tick(), version())} tick={tick} edit={edit} close={close} start={start} />);
  const q = (sel: string) => r.container.querySelector<HTMLElement>(sel)!;
  const act = (id: string) => fireEvent.click(q(`[data-image-action="${id}"]`));
  const input = (id: string, v: string) => {
    const el = q(`[data-image-input="${id}"]`) as HTMLInputElement;
    el.value = v;
    fireEvent.input(el);
  };
  return { ...r, edit, close, setImage, setVersion, setTick, q, act, input };
}

describe("panneau de retouche (I25-I27, I31)", () => {
  it("Retourner ↔ et ↕ : geometry(flipShown(document, …)) ; une image tournée bascule l'autre axe", () => {
    const { act, edit } = setup({ asset: A, w: 200, h: 150, quarterTurns: 1 });
    act("flip-h");
    act("flip-v");
    expect(edit.geometry.mock.calls.map((c) => c[0])).toEqual([{ flipY: true, quarterTurns: 1 }, { flipX: true, quarterTurns: 1 }]);
  });
  it("Tourner ⟲ et ⟳ : geometry(turnShown(document, ∓1))", () => {
    const { act, edit } = setup();
    act("turn-left");
    act("turn-right");
    expect(edit.geometry.mock.calls.map((c) => c[0])).toEqual([{ quarterTurns: 3 }, { quarterTurns: 1 }]);
  });
  it("Luminosité : aperçu du brouillon, rien d'écrit ; Valider : commit des pixels", () => {
    const { input, act, edit } = setup();
    input("brightness", "50");
    expect(edit.preview).toHaveBeenLastCalledWith({ brightness: 50 });
    expect(edit.commit).not.toHaveBeenCalled();
    act("apply");
    expect(edit.commit).toHaveBeenCalledWith({ brightness: 50 });
  });
  it("Pipette : la couleur piquée entre au brouillon (tolérance 10, plume 0, contigu) et à l'aperçu", async () => {
    const { act, edit, q } = setup();
    act("pick");
    await vi.waitFor(() => expect(edit.preview).toHaveBeenLastCalledWith({ transparent: { color: "#ffffff", tolerance: 10, soft: 0, contiguous: true } }));
    expect(q("[data-image-color]").getAttribute("data-image-color")).toBe("#ffffff");
    fireEvent.change(q('[data-image-input="mode"]'), { target: { value: "global" } });
    expect(edit.preview).toHaveBeenLastCalledWith({ transparent: { color: "#ffffff", tolerance: 10, soft: 0, contiguous: false } });
  });
  it("écriture géométrique de la séance : brouillon gardé ; autre écriture : brouillon repris du document", () => {
    const { input, edit, setVersion, setImage, q } = setup();
    input("brightness", "50");
    edit.keepsDraft.mockReturnValueOnce(true);
    setVersion(1);
    expect((q('[data-image-input="brightness"]') as HTMLInputElement).value).toBe("50");
    setImage({ asset: A, w: 200, h: 150, brightness: 20 });
    setVersion(2);
    expect((q('[data-image-input="brightness"]') as HTMLInputElement).value).toBe("20");
  });
  it("Annuler les réglages : brouillon du document, aperçu retiré, aucune écriture", () => {
    const { input, act, edit, q } = setup();
    input("contrast", "30");
    act("cancel");
    expect(edit.preview).toHaveBeenLastCalledWith(null);
    expect((q('[data-image-input="contrast"]') as HTMLInputElement).value).toBe("0");
    expect(edit.commit).not.toHaveBeenCalled();
  });
  it("Rogner : startCrop ; en mode rognage, Valider le rognage et Annuler", () => {
    const { act, edit, setTick, q } = setup();
    act("crop");
    expect(edit.startCrop).toHaveBeenCalled();
    setTick(1);
    expect(q('[data-image-action="flip-h"]')).toBeNull();
    act("crop-apply");
    expect(edit.finishCrop).toHaveBeenCalledWith(true);
    setTick(2);
    expect(q('[data-image-action="flip-h"]')).not.toBeNull();
  });
  it("Rétablir l'original : restore() ; Fermer : close()", () => {
    const { act, edit, close } = setup();
    act("restore");
    act("close");
    expect([edit.restore.mock.calls.length, close.mock.calls.length]).toEqual([1, 1]);
  });
  it("démontage : edit.close() ; draftOf et pixelParams", () => {
    const { unmount, edit } = setup();
    unmount();
    expect(edit.close).toHaveBeenCalledTimes(1);
    const d = draftOf({ asset: A, w: 1, h: 1, contrast: -5, transparent: { color: "#000000", tolerance: 3, soft: 4, contiguous: false } });
    expect(d).toEqual({ brightness: 0, contrast: -5, effects: {}, color: "#000000", tolerance: 3, soft: 4, contiguous: false, seed: null, mode: "global" });
    expect(pixelParams({ ...d, color: null })).toEqual({ contrast: -5 });
  });
  it("mode Depuis le point touché : la pipette pose couleur et départ, Valider écrit x et y", async () => {
    const { act, edit, q } = setup();
    fireEvent.change(q('[data-image-input="mode"]'), { target: { value: "seed" } });
    act("pick");
    await vi.waitFor(() => expect(edit.pickPoint).toHaveBeenCalled());
    await vi.waitFor(() => expect(edit.preview).toHaveBeenLastCalledWith({ transparent: { color: "#ffffff", tolerance: 10, soft: 0, contiguous: true, x: 3, y: 4 } }));
    act("apply");
    expect(edit.commit).toHaveBeenCalledWith({ transparent: { color: "#ffffff", tolerance: 10, soft: 0, contiguous: true, x: 3, y: 4 } });
    expect(Array.from(q('[data-image-input="mode"]').querySelectorAll("option")).map((o) => (o as HTMLOptionElement).value)).toEqual(["seed", "contiguous", "global"]);
  });
  it("start crop ouvre le rognage", () => {
    const { edit } = setup(undefined, fakeEdit(), "crop");
    expect(edit.startCrop).toHaveBeenCalledTimes(1);
  });
  it("start background arme la pipette", async () => {
    const { edit, q } = setup(undefined, fakeEdit(), "background");
    expect((q('[data-image-input="mode"]') as HTMLSelectElement).value).toBe("seed");
    await vi.waitFor(() => expect(edit.pickPoint).toHaveBeenCalledTimes(1));
    expect(edit.startCrop).not.toHaveBeenCalled();
  });
});

/** Faux moteur à pipette armable : `tap` résout le toucher en cours ; pickPoint sur une pipette armée la désarme (null). */
function armable() {
  let resolve: ((r: { color: string; x: number; y: number } | null) => void) | null = null;
  const edit = {
    ...fakeEdit(),
    pickPoint: vi.fn(() => {
      if (resolve !== null) {
        const r = resolve;
        resolve = null;
        r(null);
        return Promise.resolve(null);
      }
      return new Promise<{ color: string; x: number; y: number } | null>((res) => (resolve = res));
    }),
    mode: () => (resolve !== null ? ("pick" as const) : ("idle" as const)),
  };
  const tap = async (color: string, x: number, y: number): Promise<void> => {
    const r = resolve;
    resolve = null;
    r?.({ color, x, y });
    await Promise.resolve();
    await Promise.resolve();
  };
  return { edit, tap, armed: () => resolve !== null };
}

describe("panneau de retouche : pipette du mode point touché (OG23, T18)", () => {
  it("point touché : la pipette reste armée, chaque toucher pose le nouveau départ", async () => {
    const a = armable();
    const { act, edit, q } = setup(undefined, a.edit as unknown as ReturnType<typeof fakeEdit>);
    fireEvent.change(q('[data-image-input="mode"]'), { target: { value: "seed" } });
    act("pick");
    await a.tap("#111111", 1, 2);
    expect(a.armed()).toBe(true);
    await a.tap("#222222", 7, 8);
    expect(a.armed()).toBe(true);
    expect(edit.preview).toHaveBeenLastCalledWith({ transparent: { color: "#222222", tolerance: 10, soft: 0, contiguous: true, x: 7, y: 8 } });
  });
  it("T21 : toucher, aperçu, nouvel état du moteur à version inchangée, second toucher : mode et pipette tiennent", async () => {
    const a = armable();
    const { act, edit, q, setTick } = setup(undefined, a.edit as unknown as ReturnType<typeof fakeEdit>);
    fireEvent.change(q('[data-image-input="mode"]'), { target: { value: "seed" } });
    act("pick");
    await a.tap("#111111", 1, 2);
    setTick(1); // le moteur publie un état (pickPoint, aperçu) : la version du document n'a pas bougé
    await Promise.resolve();
    expect((q('[data-image-input="mode"]') as HTMLSelectElement).value).toBe("seed");
    expect(a.armed()).toBe(true);
    await a.tap("#222222", 7, 8);
    expect(a.armed()).toBe(true);
    expect(edit.preview).toHaveBeenLastCalledWith({ transparent: { color: "#222222", tolerance: 10, soft: 0, contiguous: true, x: 7, y: 8 } });
  });
  it("hors point touché : un toucher désarme la pipette", async () => {
    const a = armable();
    const { act, q } = setup(undefined, a.edit as unknown as ReturnType<typeof fakeEdit>);
    fireEvent.change(q('[data-image-input="mode"]'), { target: { value: "contiguous" } });
    act("pick");
    await a.tap("#111111", 1, 2);
    expect(a.armed()).toBe(false);
  });
  it("Valider, Annuler les réglages et changement de mode désarment la pipette", async () => {
    for (const end of ["apply", "cancel", "mode"]) {
      const a = armable();
      const { act, q, unmount } = setup(undefined, a.edit as unknown as ReturnType<typeof fakeEdit>);
      fireEvent.change(q('[data-image-input="mode"]'), { target: { value: "seed" } });
      act("pick");
      await a.tap("#111111", 1, 2);
      expect(a.armed(), end).toBe(true);
      if (end === "mode") fireEvent.change(q('[data-image-input="mode"]'), { target: { value: "global" } });
      else act(end);
      await Promise.resolve();
      expect(a.armed(), end).toBe(false);
      unmount();
    }
  });
  it("le mode vit dans le brouillon : annuler/rétablir le resynchronise", () => {
    const { q, setVersion, setImage } = setup({ asset: A, w: 200, h: 150, transparent: { color: "#000000", tolerance: 10, soft: 0, contiguous: true, x: 3, y: 4 } });
    const mode = () => (q('[data-image-input="mode"]') as HTMLSelectElement).value;
    expect(mode()).toBe("seed");
    setImage({ asset: A, w: 200, h: 150, transparent: { color: "#000000", tolerance: 10, soft: 0, contiguous: true } });
    setVersion(1);
    expect(mode()).toBe("contiguous");
    setImage({ asset: A, w: 200, h: 150, transparent: { color: "#000000", tolerance: 10, soft: 0, contiguous: false } });
    setVersion(2);
    expect(mode()).toBe("global");
    setImage({ asset: A, w: 200, h: 150, transparent: { color: "#000000", tolerance: 10, soft: 0, contiguous: true, x: 5, y: 6 } });
    setVersion(3);
    expect(mode()).toBe("seed");
  });
  it("après annulation vers un état sans départ, Valider n'écrit plus x et y", async () => {
    const { q, setVersion, setImage, act, edit } = setup({ asset: A, w: 200, h: 150, transparent: { color: "#000000", tolerance: 10, soft: 0, contiguous: true, x: 3, y: 4 } });
    setImage({ asset: A, w: 200, h: 150, transparent: { color: "#000000", tolerance: 10, soft: 0, contiguous: true } });
    setVersion(1);
    expect((q('[data-image-input="mode"]') as HTMLSelectElement).value).toBe("contiguous");
    act("apply");
    expect(edit.commit).toHaveBeenLastCalledWith({ transparent: { color: "#000000", tolerance: 10, soft: 0, contiguous: true } });
  });
});

describe("panneau de retouche (OG34) : design des îlots", () => {
  const icon = (el: Element | null): string | null => el?.querySelector("svg[data-icon]")?.getAttribute("data-icon") ?? null;
  it("îlot à en-tête : titre et Fermer (icône close) ; plus de classe rb-editor", () => {
    const { q } = setup();
    const root = q("#image-retouche");
    expect(root.classList.contains("rb-imgedit")).toBe(true);
    expect(root.classList.contains("rb-editor")).toBe(false);
    expect(q(".rb-imgedit-head h2").textContent).toBe("Retouche de l'image");
    expect(icon(q('[data-image-action="close"]'))).toBe("close");
  });
  it("géométrie : cinq boutons à icône Lucide, libellé lisible par les lecteurs d'écran", () => {
    const { q } = setup();
    const ids = ["crop", "flip-h", "flip-v", "turn-left", "turn-right"];
    expect(ids.map((id) => icon(q(`[data-image-action="${id}"]`)))).toEqual(["crop", "flip-horizontal", "flip-vertical", "rotate-ccw-square", "rotate-cw-square"]);
    expect(ids.map((id) => q(`[data-image-action="${id}"]`).getAttribute("aria-label"))).toEqual(["Rogner", "Retourner horizontalement", "Retourner verticalement", "Tourner à gauche", "Tourner à droite"]);
  });
  it("rognage : Valider le rognage (check) et Annuler (close), libellés visibles", () => {
    const { q, act, setTick } = setup();
    act("crop");
    setTick(1);
    expect([icon(q('[data-image-action="crop-apply"]')), q('[data-image-action="crop-apply"]').textContent]).toEqual(["check", "Valider le rognage"]);
    expect([icon(q('[data-image-action="crop-cancel"]')), q('[data-image-action="crop-cancel"]').textContent]).toEqual(["close", "Annuler"]);
  });
  it("curseurs : icône, libellé et valeur lue ; la valeur suit le brouillon", () => {
    const { q, input } = setup({ asset: A, w: 200, h: 150, brightness: 20 });
    const row = (k: string) => q(`[data-image-input="${k}"]`).closest(".rb-imgedit-range")!;
    expect(icon(row("brightness"))).toBe("sun");
    expect(icon(row("contrast"))).toBe("contrast");
    expect(row("brightness").querySelector("output")!.textContent).toBe("20");
    input("brightness", "-35");
    expect(row("brightness").querySelector("output")!.textContent).toBe("-35");
    expect(row("tolerance").querySelector("output")!.textContent).toBe("10");
  });
  it("pipette : bouton large à icône pipette ; pastille en damier sans couleur", () => {
    const { q } = setup();
    expect([icon(q('[data-image-action="pick"]')), q('[data-image-action="pick"]').textContent]).toEqual(["pipette", "Pipette"]);
    expect(q("[data-image-color]").hasAttribute("data-empty")).toBe(true);
  });
  it("pied : Valider (check), Annuler les réglages (undo), Rétablir l'original (rotate-ccw)", () => {
    const { q } = setup();
    expect(["apply", "cancel", "restore"].map((id) => icon(q(`[data-image-action="${id}"]`)))).toEqual(["check", "undo", "rotate-ccw"]);
  });
  it("raccourcis : I arme la pipette, Ctrl+Entrée valide ; en rognage Ctrl+Entrée valide le rognage", async () => {
    const { q, edit, setTick } = setup();
    const root = q("#image-retouche");
    fireEvent.keyDown(root, { key: "i" });
    expect(edit.pickPoint).toHaveBeenCalledTimes(1);
    await Promise.resolve();
    fireEvent.keyDown(root, { key: "Enter", ctrlKey: true });
    expect(edit.commit).toHaveBeenCalledTimes(1);
    fireEvent.click(q('[data-image-action="crop"]'));
    setTick(1);
    fireEvent.keyDown(root, { key: "Enter", ctrlKey: true });
    expect(edit.finishCrop).toHaveBeenCalledWith(true);
  });
  it("raccourcis : une lettre tapée dans la liste Départ n'arme rien", () => {
    const { q, edit } = setup();
    fireEvent.keyDown(q('[data-image-input="mode"]'), { key: "i" });
    expect(edit.pickPoint).not.toHaveBeenCalled();
  });
});

describe("panneau de retouche (OJ9) : filtres, forme", () => {
  const FILTERS = ["none", "bw", "sepia", "warm", "cool", "vivid", "soft", "faded"];
  const press = (el: Element): boolean => el.getAttribute("aria-pressed") === "true";
  it("huit vignettes de filtre (Aucun, Noir et blanc, Sépia…), boutons-bascule nommés ; Aucun enfoncé au départ", () => {
    const { q, container } = setup();
    const ids = [...container.querySelectorAll("[data-image-filter]")].map((e) => e.getAttribute("data-image-filter"));
    expect(ids).toEqual(FILTERS);
    expect(q('[data-image-filter="sepia"]').getAttribute("aria-label")).toBe("Sépia");
    expect(q('[data-image-filter="bw"]').getAttribute("aria-label")).toBe("Noir et blanc");
    expect(press(q('[data-image-filter="none"]'))).toBe(true);
    expect(press(q('[data-image-filter="sepia"]'))).toBe(false);
  });
  it("une vignette sans bitmap prêt est une pastille de couleur", () => {
    const { q } = setup();
    expect(q('[data-image-filter="sepia"] [data-thumb]').getAttribute("data-thumb")).toBe("color");
  });
  it("filterThumb : applique le filtre sur une copie, l'original reste intact", () => {
    const src = new Uint8ClampedArray([200, 100, 50, 255, 10, 20, 30, 128]);
    const out = filterThumb(src, "sepia");
    expect(Array.from(src)).toEqual([200, 100, 50, 255, 10, 20, 30, 128]);
    expect(Array.from(out)).not.toEqual(Array.from(src));
    expect([out[3], out[7]]).toEqual([255, 128]);
  });
  it("toucher Sépia : aperçu avec effects.filter ; l'intensité apparaît ; Aucun la retire", () => {
    const { q, edit, input } = setup();
    expect(q('[data-image-input="amount"]', ) ?? null).toBeNull();
    fireEvent.click(q('[data-image-filter="sepia"]'));
    expect(edit.preview).toHaveBeenLastCalledWith({ effects: { filter: "sepia" } });
    expect(press(q('[data-image-filter="sepia"]'))).toBe(true);
    expect(press(q('[data-image-filter="none"]'))).toBe(false);
    input("amount", "50");
    expect(edit.preview).toHaveBeenLastCalledWith({ effects: { filter: "sepia", amount: 50 } });
    fireEvent.click(q('[data-image-filter="none"]'));
    expect(edit.preview).toHaveBeenLastCalledWith({});
    expect(q('[data-image-input="amount"]') ?? null).toBeNull();
  });
  it("saturation, flou, coins : chaque curseur met l'aperçu à jour avec les bons effects", () => {
    const { edit, input } = setup();
    input("saturation", "-40");
    expect(edit.preview).toHaveBeenLastCalledWith({ effects: { saturation: -40 } });
    input("blur", "30");
    expect(edit.preview).toHaveBeenLastCalledWith({ effects: { saturation: -40, blur: 30 } });
    input("corners", "60");
    expect(edit.preview).toHaveBeenLastCalledWith({ effects: { saturation: -40, blur: 30, corners: 60 } });
    input("saturation", "0");
    expect(edit.preview).toHaveBeenLastCalledWith({ effects: { blur: 30, corners: 60 } });
  });
  it("ombre : bascule ; curseurs seulement activée ; défauts [50, 30]", () => {
    const { q, act, edit, input } = setup();
    expect(press(q('[data-image-action="shadow"]'))).toBe(false);
    expect(q('[data-image-input="shadow-strength"]') ?? null).toBeNull();
    act("shadow");
    expect(press(q('[data-image-action="shadow"]'))).toBe(true);
    expect(edit.preview).toHaveBeenLastCalledWith({ effects: { shadow: [50, 30] } });
    input("shadow-strength", "80");
    input("shadow-offset", "10");
    expect(edit.preview).toHaveBeenLastCalledWith({ effects: { shadow: [80, 10] } });
    act("shadow");
    expect(edit.preview).toHaveBeenLastCalledWith({});
    expect(q('[data-image-input="shadow-offset"]') ?? null).toBeNull();
  });
  it("contour : aucune pastille ni aucun libellé du panneau ne lit un code hexadécimal", () => {
    const { q, act, container } = setup();
    act("outline");
    const dots = [...container.querySelectorAll<HTMLElement>("[data-image-outline-color]")];
    expect(dots).toHaveLength(15);
    expect(dots.map((d) => d.getAttribute("aria-label"))).toEqual(["noir", "blanc", "rouge", "rose", "mauve", "violet", "indigo", "bleu", "cyan", "bleu-vert", "vert", "vert clair", "jaune", "orange", "bronze"].map((n) => `Couleur ${n}`));
    for (const el of container.querySelectorAll("[aria-label]")) expect(el.getAttribute("aria-label"), el.outerHTML).not.toContain("#");
    expect(q('[data-image-outline-color="#fa5252"]').getAttribute("aria-label")).toBe("Couleur rouge");
  });
  it("contour : bascule ; défauts [3, noir de la palette] ; épaisseur ; pastilles de la palette", () => {
    const { q, act, edit, input } = setup();
    expect(q('[data-image-input="outline-width"]') ?? null).toBeNull();
    act("outline");
    expect(edit.preview).toHaveBeenLastCalledWith({ effects: { outline: [3, "#1e1e1e"] } });
    input("outline-width", "12");
    fireEvent.click(q('[data-image-outline-color="#fa5252"]'));
    expect(edit.preview).toHaveBeenLastCalledWith({ effects: { outline: [12, "#fa5252"] } });
    expect(press(q('[data-image-outline-color="#fa5252"]'))).toBe(true);
    expect(press(q('[data-image-outline-color="#1e1e1e"]'))).toBe(false);
    act("outline");
    expect(edit.preview).toHaveBeenLastCalledWith({});
  });
  it("Valider : une seule écriture, avec effects", () => {
    const { q, act, edit, input } = setup();
    fireEvent.click(q('[data-image-filter="warm"]'));
    input("blur", "10");
    act("outline");
    act("apply");
    expect(edit.commit).toHaveBeenCalledTimes(1);
    expect(edit.commit).toHaveBeenCalledWith({ effects: { filter: "warm", blur: 10, outline: [3, "#1e1e1e"] } });
  });
  it("Annuler les réglages : le brouillon redevient celui du document ; Rétablir l'original inchangé", () => {
    const { q, act, edit, input } = setup({ asset: A, w: 200, h: 150, effects: { filter: "bw", corners: 20 } });
    input("corners", "90");
    fireEvent.click(q('[data-image-filter="cool"]'));
    act("cancel");
    expect(edit.preview).toHaveBeenLastCalledWith(null);
    expect(press(q('[data-image-filter="bw"]'))).toBe(true);
    expect((q('[data-image-input="corners"]') as HTMLInputElement).value).toBe("20");
    act("restore");
    expect(edit.restore).toHaveBeenCalledTimes(1);
  });
  it("un document qui a des effets les montre à l'ouverture", () => {
    const { q } = setup({ asset: A, w: 200, h: 150, effects: { filter: "sepia", amount: 70, saturation: 25, blur: 5, corners: 40, shadow: [60, 20], outline: [4, "#228be6"] } });
    expect(press(q('[data-image-filter="sepia"]'))).toBe(true);
    const v = (k: string) => (q(`[data-image-input="${k}"]`) as HTMLInputElement).value;
    expect(["amount", "saturation", "blur", "corners", "shadow-strength", "shadow-offset", "outline-width"].map(v)).toEqual(["70", "25", "5", "40", "60", "20", "4"]);
    expect(press(q('[data-image-action="shadow"]'))).toBe(true);
    expect(press(q('[data-image-action="outline"]'))).toBe(true);
    expect(press(q('[data-image-outline-color="#228be6"]'))).toBe(true);
  });
  it("draftOf et pixelParams font l'aller-retour des effets", () => {
    const effects = { filter: "vivid", saturation: -10 } as const;
    expect(draftOf({ asset: A, w: 1, h: 1, effects }).effects).toEqual(effects);
    expect(pixelParams({ ...draftOf(null), effects })).toEqual({ effects });
    expect(pixelParams(draftOf(null))).toEqual({});
  });
  it("clavier : curseurs natifs (flèches), vignettes atteignables ; flèches gauche et droite passent d'une vignette à l'autre", () => {
    const { q, container } = setup();
    for (const k of ["amount", "saturation", "blur", "corners"]) {
      fireEvent.click(q('[data-image-filter="sepia"]'));
      const el = q(`[data-image-input="${k}"]`) as HTMLInputElement;
      expect([el.type, el.getAttribute("tabindex"), el.step]).toEqual(["range", null, k === "amount" ? "5" : "1"]);
    }
    const none = q('[data-image-filter="none"]');
    none.focus();
    fireEvent.keyDown(none, { key: "ArrowRight" });
    expect(container.ownerDocument.activeElement).toBe(q('[data-image-filter="bw"]'));
    fireEvent.keyDown(q('[data-image-filter="bw"]'), { key: "ArrowLeft" });
    expect(container.ownerDocument.activeElement).toBe(none);
    fireEvent.keyDown(none, { key: "ArrowLeft" });
    expect(container.ownerDocument.activeElement).toBe(q('[data-image-filter="faded"]'));
  });
  it("tactile : la feuille de style fixe 48 px au moins aux curseurs, vignettes, bascules et pastilles", () => {
    const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "rb.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ sel: (m[1] ?? "").split(",").map((t) => t.trim()), decl: m[2] ?? "" }));
    const decl = (sel: string): string => rules.filter((r) => r.sel.includes(sel)).map((r) => r.decl).join(";");
    expect(decl(".rb-imgedit")).toMatch(/--rb-btn-size:\s*48px/);
    expect(decl(".rb-imgedit-range input[type=\"range\"]")).toMatch(/block-size:\s*48px/);
    expect(decl(".rb-imgedit-filter")).toMatch(/min-inline-size:\s*48px/);
    expect(decl(".rb-imgedit-filter")).toMatch(/min-block-size:\s*48px/);
  });
  it("vignettes image : le dessin vient après la pose de la taille du canevas (sinon il est effacé)", () => {
    const seen: (string | null)[] = [];
    const ctx = { putImageData: vi.fn() };
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
      ctx.putImageData.mockImplementation(() => seen.push(this.getAttribute("width")));
      return ctx as unknown as CanvasRenderingContext2D;
    });
    vi.stubGlobal("ImageData", class { constructor(readonly data: Uint8ClampedArray, readonly width: number, readonly height: number) {} });
    const edit = fakeEdit();
    edit.thumbnail.mockReturnValue({ width: 2, height: 2, data: new Uint8ClampedArray(16), colorSpace: "srgb" } as unknown as globalThis.ImageData);
    const { container } = setup(undefined, edit);
    expect(container.querySelectorAll('canvas[data-thumb="image"]').length).toBe(8);
    expect(ctx.putImageData).toHaveBeenCalledTimes(8);
    expect(seen).toEqual(Array(8).fill("2"));
    getContext.mockRestore();
    vi.unstubAllGlobals();
  });
  it("curseurs d'une même section : chacun réserve la place de l'icône (même début de piste)", () => {
    const { container } = setup();
    for (const row of container.querySelectorAll(".rb-imgedit-range")) expect(row.querySelector(".rb-icon, .rb-imgedit-gap")).not.toBeNull();
  });
});

describe("section Fond (OJ83, D9, D11-D15)", () => {
  function fond(etat: "" | "calcul" | "pret" = "") {
    const listeners = new Set<() => void>();
    let e: string = etat;
    let busy = etat === "calcul";
    let msg: string | null = null;
    const f = {
      retirer: vi.fn(() => {
        e = "calcul";
        busy = true;
        msg = "Je retire le fond…";
        for (const l of listeners) l();
      }),
      peindre: vi.fn(),
      arreter: vi.fn(() => {
        e = "arret";
        busy = false;
        msg = "Arrêté. La photo n'a pas changé.";
        for (const l of listeners) l();
      }),
      etat: () => e,
      message: () => msg,
      occupe: () => busy,
      onChange: (cb: () => void) => (listeners.add(cb), () => void listeners.delete(cb)),
    };
    return f;
  }
  function brushEdit() {
    const base = fakeEdit();
    let mode: "idle" | "crop" | "pick" | "brush" = "idle";
    let spec: { mode: string; taillePx: number } | null = null;
    const edit = {
      ...base,
      /** Comme le moteur : un état publié (impulsion `tick`) à chaque changement de mode. */
      notify: (): void => undefined,
      mode: () => mode,
      brush: vi.fn((b: { mode: "garder" | "retirer"; taillePx: number } | null, _onTrait?: (t: unknown) => void) => {
        spec = b;
        mode = b === null ? "idle" : "brush";
        edit.notify();
      }),
      brushMove: vi.fn(() => mode === "brush"),
      brushPress: vi.fn(() => mode === "brush"),
      brushAbort: vi.fn(),
      spec: () => spec,
    };
    return edit;
  }
  function monte(f = fond(), edit = brushEdit(), image: ImageData = { asset: A, w: 200, h: 150 }) {
    const [img] = createSignal<ImageData | null>(image);
    const [tick, setTick] = createSignal(0);
    edit.notify = () => setTick((n) => n + 1);
    const r = render(() => <ImagePanel image={img} version={() => 0} tick={tick} edit={edit} close={vi.fn()} fond={f} />);
    const q = (sel: string) => r.container.querySelector<HTMLElement>(sel);
    const key = (target: Element, k: string) => fireEvent.keyDown(target, { key: k });
    return { ...r, f, edit, q, key, setTick };
  }

  it("le bouton « Retirer le fond » est en tête du panneau, en mots simples", () => {
    const { q, container } = monte();
    const sec = container.querySelectorAll("section")[0]!;
    expect(sec.getAttribute("aria-label")).toBe("Fond");
    expect(q('[data-image-action="remove-background"]')!.textContent).toContain("Retirer le fond");
    expect(container.textContent).not.toMatch(/modèle|ONNX|masque|segmentation/i);
  });
  it("sans `fond` (anciens montages) : aucune section Fond", () => {
    const { container } = setup();
    expect(container.querySelector('[aria-label="Fond"]')).toBeNull();
  });
  it("toucher « Retirer le fond » lance le calcul ; l'attente montre un texte et « Arrêter », qui reçoit le focus", async () => {
    const { q, f } = monte();
    fireEvent.click(q('[data-image-action="remove-background"]')!);
    expect(f.retirer).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(q('[data-image-action="remove-background-stop"]')).not.toBeNull());
    expect(q('[role="status"]')!.textContent).toContain("Je retire le fond…");
    expect(document.activeElement).toBe(q('[data-image-action="remove-background-stop"]'));
  });
  it("Échap dans le panneau pendant le calcul l'arrête ; hors calcul, Échap passe (le moteur la garde)", async () => {
    const { q, f, key, container } = monte();
    const ev = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    container.querySelector(".rb-imgedit")!.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
    fireEvent.click(q('[data-image-action="remove-background"]')!);
    await vi.waitFor(() => expect(q('[data-image-action="remove-background-stop"]')).not.toBeNull());
    key(q('[data-image-action="remove-background-stop"]')!, "Escape");
    expect(f.arreter).toHaveBeenCalledTimes(1);
  });
  it("après un détourage : « Garder » et « Retirer » arment le pinceau avec la taille choisie ; G et R au clavier", async () => {
    const { q, edit, key } = monte(fond("pret"), brushEdit(), { asset: A, w: 200, h: 150, sourceAsset: "cd".repeat(32) });
    fireEvent.click(q('[data-image-action="brush-remove"]')!);
    expect(edit.brush).toHaveBeenLastCalledWith({ mode: "retirer", taillePx: 40 }, expect.any(Function));
    const size = q('[data-image-input="brush-size"]') as HTMLInputElement;
    size.value = "80";
    fireEvent.input(size);
    expect(edit.brush).toHaveBeenLastCalledWith({ mode: "retirer", taillePx: 80 }, expect.any(Function));
    key(q('[data-image-action="brush-keep"]')!, "g");
    expect(edit.brush).toHaveBeenLastCalledWith({ mode: "garder", taillePx: 80 }, expect.any(Function));
    key(q('[data-image-action="brush-keep"]')!, "r");
    expect(edit.brush).toHaveBeenLastCalledWith({ mode: "retirer", taillePx: 80 }, expect.any(Function));
  });
  it("le trait rendu par le moteur part au contrôleur", () => {
    const { q, edit, f } = monte(fond("pret"), brushEdit(), { asset: A, w: 200, h: 150, sourceAsset: "cd".repeat(32) });
    fireEvent.click(q('[data-image-action="brush-keep"]')!);
    const onTrait = edit.brush.mock.calls.at(-1)![1] as (t: unknown) => void;
    onTrait({ mode: "garder", rayon: 3, points: [1, 2] });
    expect(f.peindre).toHaveBeenCalledWith({ mode: "garder", rayon: 3, points: [1, 2] });
  });
  it("pinceau armé : flèches et P vont au pinceau ; hors pinceau, ces touches et G, R passent (tableau)", () => {
    const { q, edit, container } = monte(fond("pret"), brushEdit(), { asset: A, w: 200, h: 150, sourceAsset: "cd".repeat(32) });
    const panel = container.querySelector(".rb-imgedit")!;
    const send = (k: string): boolean => {
      const ev = new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });
      panel.dispatchEvent(ev);
      return ev.defaultPrevented;
    };
    expect(send("ArrowRight")).toBe(false);
    expect(send("p")).toBe(false);
    fireEvent.click(q('[data-image-action="brush-remove"]')!);
    expect(send("ArrowRight")).toBe(true);
    expect(edit.brushMove).toHaveBeenLastCalledWith(1, 0);
    expect(send("ArrowUp")).toBe(true);
    expect(edit.brushMove).toHaveBeenLastCalledWith(0, -1);
    expect(send("p")).toBe(true);
    expect(edit.brushPress).toHaveBeenCalled();
  });
  it("sans détourage ni photo modifiée : pas de pinceau, G et R passent au tableau", () => {
    const { q, container } = monte();
    expect(q('[data-image-action="brush-keep"]')).toBeNull();
    const ev = new KeyboardEvent("keydown", { key: "g", bubbles: true, cancelable: true });
    container.querySelector(".rb-imgedit")!.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
  });
  it("un trait en calcul n'est pas l'attente de « Retirer le fond » : bascules gardées, focus inchangé, G pris", () => {
    const f = fond("pret");
    let e = "pinceau";
    const f2 = { ...f, etat: () => e, occupe: () => e === "pinceau" };
    const { q, edit } = monte(f2, brushEdit(), { asset: A, w: 200, h: 150, sourceAsset: "cd".repeat(32) });
    fireEvent.click(q('[data-image-action="brush-remove"]')!);
    expect(q('[data-image-action="brush-keep"]')).not.toBeNull();
    expect(q('[data-image-action="remove-background-stop"]')).toBeNull();
    expect(document.activeElement).not.toBe(q('[data-image-action="remove-background-stop"]'));
    fireEvent.keyDown(q('[data-image-action="brush-keep"]')!, { key: "g" });
    expect(edit.brush).toHaveBeenLastCalledWith({ mode: "garder", taillePx: 40 }, expect.any(Function));
    e = "pret";
  });
  it("flèches sur la réglette ou sur une vignette de filtre : jamais au pinceau", () => {
    const { q, edit } = monte(fond("pret"), brushEdit(), { asset: A, w: 200, h: 150, sourceAsset: "cd".repeat(32) });
    fireEvent.click(q('[data-image-action="brush-remove"]')!);
    edit.brushMove.mockClear();
    fireEvent.keyDown(q('[data-image-input="brush-size"]')!, { key: "ArrowRight" });
    fireEvent.keyDown(q('[data-image-filter="bw"]')!, { key: "ArrowRight" });
    expect(edit.brushMove).not.toHaveBeenCalled();
  });
});
