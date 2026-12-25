import { afterEach, describe, expect, it, vi } from "vitest";
import { createFakeAnnotationWindows, type FakeAnnotationOptions } from "../platform/annotation-fake";
import { addedToPageMessage, captureFailedMessage, INK_BACK_MESSAGE, INK_BACK_TAB_MESSAGE, INK_LOST_MESSAGE, INK_PENDING_MESSAGE, sentToBoardMessage, type AnnotationCommand, type CapturedImage, type CaptureOutcome, type Returned, type SendRequest, type SendResult } from "../platform/annotation-port";
import type { DroppedFile } from "../platform/files";
import type { ImportReport } from "../platform/import";
import { ANNOTATION_REMOTE_ACTIONS, type StartMode } from "../toolbar";
import { BUILTIN_PROFILES } from "../toolbar-profiles";
import { createAnnotationController, createRemoteToolbarHost, offerCompatRelaunch, RELAUNCH_QUESTION, type AnnotationDeps } from "./annotation";
import type { ToolbarHost } from "./toolbar-host";

const report = (o: Partial<ImportReport> = {}): ImportReport => ({ opened: [], inserted: [], refused: [], failed: [], ...o });
const dropped = (name: string, size: number, mime: string): DroppedFile => ({
  name,
  size,
  mime,
  head: async () => new Uint8Array(),
  blob: async () => new Blob([]),
});
const png: DroppedFile = dropped("carre.png", 10, "image/png");

function setup(
  o: FakeAnnotationOptions & {
    tab?: string | null;
    screens?: number;
    report?: ImportReport;
    backdrop?: boolean;
    startMode?: StartMode;
    originKind?: "board" | "annotation" | null;
    sent?: SendResult | null;
    frame?: () => boolean;
    palmEraser?: () => boolean;
    onSent?: (page: number) => void;
  } = {},
) {
  const windows = createFakeAnnotationWindows(o);
  const log: string[] = [];
  let active = "t1";
  const deps: { -readonly [K in keyof AnnotationDeps<string>]: AnnotationDeps<string>[K] } = {
    windows,
    annotationTab: vi.fn(async () => (o.tab === undefined ? "ANN" : o.tab)),
    encodeTab: vi.fn(async () => new Uint8Array([5, 6, 7])),
    replaceAnnotation: vi.fn(async (b: Uint8Array) => {
      log.push(`replace ${b.length}`);
      return true;
    }),
    activeTabId: () => active,
    showTab: vi.fn((id: string) => {
      active = id;
      log.push(`show ${id}`);
    }),
    importFiles: vi.fn(async (f: readonly DroppedFile[]) => {
      log.push(`import ${f.map((x) => x.name).join(",")}`);
      return o.report ?? report();
    }),
    pageNumber: () => 1,
    dropEmptyAnnotation: vi.fn(() => void log.push("drop")),
    say: vi.fn(async (m: string) => {
      log.push(`say ${m}`);
    }),
    bar: () => ({ dock: "top", thickness: 48 }),
    profile: () => BUILTIN_PROFILES[0]!,
    screens: o.screens ?? 1,
    annotationBackdrop: vi.fn(() =>
      o.backdrop === true ? { ref: { id: "ab".repeat(32), name: "capture-du-bureau.png", mime: "image/png", size: 8 }, w: 320, h: 180 } : null,
    ),
    setAnnotationBackdrop: vi.fn(async (img: CapturedImage | null, page?: number) => {
      log.push(`backdrop ${img === null ? "null" : `${img.width}x${img.height}`} ${page ?? "-"}`);
      return true;
    }),
    sendCapture: vi.fn(async (r: SendRequest) => {
      log.push(`send ${r.to} ${r.origin} ${r.image === null ? "blanc" : "image"}`);
      return o.sent === undefined ? { to: r.to, page: 2 } : o.sent;
    }),
    startMode: () => o.startMode ?? "board",
    originKind: (id: string | null) => (o.originKind === undefined ? (id === null ? null : "board") : o.originKind),
    ...(o.transparent === undefined ? {} : { transparent: o.transparent }),
    ...(o.frame === undefined ? {} : { frame: o.frame }),
    ...(o.palmEraser === undefined ? {} : { palmEraser: o.palmEraser }),
    ...(o.onSent === undefined ? {} : { sent: o.onSent }),
  };
  const ctl = createAnnotationController(deps);
  return { ctl, windows, deps, log, setActive: (id: string) => { active = id; } };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("contrôleur d'annotation (C11a)", () => {
  it("entrée : onglet encodé, document reçu en base64 par le canal JSON, actif en dessin, Stylo envoyé", async () => {
    const { ctl, windows } = setup();
    await ctl.enter();
    expect(ctl.state()).toMatchObject({ active: true, pointer: "draw", screen: 0 });
    expect(windows.received()).toEqual(new Uint8Array([5, 6, 7]));
    expect(windows.sent[0]).toEqual({ kind: "setTool", tool: "pen" });
    expect(windows.log).toEqual(expect.arrayContaining(["enter 0", "pointer draw"]));
  });
  it("plafond : annotationTab null → pas d'entrée", async () => {
    const { ctl, windows } = setup({ tab: null });
    await ctl.enter();
    expect(ctl.state().active).toBe(false);
    expect(windows.log.some((l) => l.startsWith("enter"))).toBe(false);
  });
  it("double clic : une seule entrée (RF2, P6)", async () => {
    const { ctl, windows } = setup();
    await Promise.all([ctl.enter(), ctl.enter()]);
    expect(windows.log.filter((l) => l.startsWith("enter"))).toHaveLength(1);
  });
  it("entrée et sortie lancées ensemble : la sortie attend l'entrée (file unique, pas de refus)", async () => {
    const { ctl, windows } = setup();
    await Promise.all([ctl.enter(), ctl.exit()]);
    expect(ctl.state().active).toBe(false);
    expect(windows.log.filter((l) => l.startsWith("enter"))).toHaveLength(1);
    expect(windows.log).toContain("leave");
  });
  it("sortie, document changé : replaceAnnotation(octets rendus), puis onglet d'origine montré", async () => {
    const { ctl, deps, log, setActive } = setup({ draw: async (b) => new Uint8Array([...b, 1]) });
    await ctl.enter();
    setActive("autre");
    await ctl.exit();
    expect(ctl.state().active).toBe(false);
    expect(log).toEqual(["replace 4", "show t1"]);
    expect(deps.replaceAnnotation).toHaveBeenCalledWith(new Uint8Array([5, 6, 7, 1]));
  });
  it("OT36 (C25) : envoi sans rien avoir écrit : l'onglet vierge est retiré après l'envoi", async () => {
    const { ctl, log } = setup();
    await ctl.enter();
    await ctl.send("new");
    expect(log.indexOf("drop")).toBeGreaterThan(log.findIndex((l) => l.startsWith("send ")));
  });
  it("OT36 (C25) : sortie sans rien écrire : l'onglet d'annotation vide est proposé au retrait ; avec encre, non", async () => {
    const quiet = setup();
    await quiet.ctl.enter();
    await quiet.ctl.exit();
    expect(quiet.deps.dropEmptyAnnotation).toHaveBeenCalledTimes(1);
    const inked = setup({ draw: async (b) => new Uint8Array([...b, 1]) });
    await inked.ctl.enter();
    await inked.ctl.exit();
    expect(inked.deps.dropEmptyAnnotation).not.toHaveBeenCalled();
  });
  it("sortie sans changement : replaceAnnotation non appelé", async () => {
    const { ctl, deps } = setup();
    await ctl.enter();
    await ctl.exit();
    expect(deps.replaceAnnotation).not.toHaveBeenCalled();
  });
  it("faux hôte muet : sortie après 5 s, avis, onglet inchangé (P4)", async () => {
    vi.useFakeTimers();
    const { ctl, deps, windows } = setup({ mute: true });
    await ctl.enter();
    const done = ctl.exit();
    await vi.advanceTimersByTimeAsync(4999);
    expect(ctl.state().active).toBe(true);
    await vi.advanceTimersByTimeAsync(1);
    await done;
    expect(ctl.state().active).toBe(false);
    expect(deps.say).toHaveBeenCalledWith(INK_LOST_MESSAGE);
    expect(deps.replaceAnnotation).not.toHaveBeenCalled();
    expect(windows.log).toContain("leave");
  });
  it("bascule : Sélection → souris, autre outil → dessin ; toggle revient au dernier outil de dessin (P8)", async () => {
    const { ctl, windows } = setup();
    await ctl.enter();
    ctl.command({ kind: "setTool", tool: "rect" });
    ctl.command({ kind: "setTool", tool: "select" });
    await Promise.resolve();
    expect(ctl.state().pointer).toBe("mouse");
    await ctl.toggle();
    expect(ctl.state().pointer).toBe("draw");
    expect(windows.sent.at(-1)).toEqual({ kind: "setTool", tool: "rect" });
    await ctl.toggle();
    expect(windows.sent.at(-1)).toEqual({ kind: "setTool", tool: "select" });
    expect(windows.log).toEqual(expect.arrayContaining(["pointer mouse", "pointer draw"]));
  });
  it("demande de sortie (Échap, CloseRequested simulé) : sortie", async () => {
    const { ctl, windows } = setup();
    await ctl.enter();
    windows.requestExit();
    await vi.waitFor(() => expect(ctl.state().active).toBe(false));
  });
  it("dépôt sur la zone : sortie d'abord, puis importFiles(files, null) ; objet inséré → « ajouté à la page N » (P17)", async () => {
    const { ctl, deps, log } = setup({ report: report({ inserted: ["carre.png"] }) });
    await ctl.enter();
    await ctl.dropOnZone([png], { x: 3, y: 4 });
    expect(log).toEqual(["show t1", "drop", "import carre.png", `say ${addedToPageMessage(1)}`]);
    expect(deps.say).toHaveBeenLastCalledWith(addedToPageMessage(1), "info"); // OF6 : succès, icône d'information
    expect(deps.importFiles).toHaveBeenCalledWith([png], null);
  });
  it("dépôt d'un document : nouvel onglet par importFiles, aucun avis d'ajout", async () => {
    const { ctl, log } = setup({ report: report({ opened: ["x.roomboard"] }) });
    await ctl.enter();
    await ctl.dropOnZone([dropped("x.roomboard", 3, "")], null);
    expect(log.some((l) => l.startsWith("say"))).toBe(false);
  });
  it("dépôt refusé : sortie faite, aucun avis d'ajout (RF4)", async () => {
    const { ctl, log } = setup({ report: report({ refused: ["x.exe"] }) });
    await ctl.enter();
    await ctl.dropOnZone([dropped("x.exe", 3, "")], null);
    expect(ctl.state().active).toBe(false);
    expect(log.some((l) => l.startsWith("say"))).toBe(false);
  });
  it("écran suivant : place sur l'écran suivant ; rien à un écran", async () => {
    const two = setup({ screens: 2 });
    await two.ctl.enter();
    await two.ctl.nextScreen();
    expect(two.ctl.state().screen).toBe(1);
    expect(two.windows.log).toContain("place 1");
    const one = setup({ screens: 1 });
    await one.ctl.enter();
    await one.ctl.nextScreen();
    expect(one.windows.log.some((l) => l.startsWith("place"))).toBe(false);
  });
  it("échec de l'entrée : état rendu inactif, avis « Annotation impossible »", async () => {
    const { ctl, windows, deps } = setup();
    windows.enter = async () => {
      throw new Error("pas d'écran");
    };
    await ctl.enter();
    expect(ctl.state().active).toBe(false);
    expect(deps.say).toHaveBeenCalledWith("Annotation impossible : pas d'écran");
  });
  it("close : sortie si active, puis annotate détruite", async () => {
    const { ctl, windows } = setup();
    await ctl.enter();
    expect(await ctl.close()).toBe(true);
    expect(windows.log.slice(-2)).toEqual(["leave", "close"]);
  });
  it("encodeTab qui lève : enter ne rejette pas, avis « Annotation impossible », état inactif", async () => {
    const { ctl, deps, log } = setup();
    (deps.encodeTab as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("encodage"));
    await expect(ctl.enter()).resolves.toBeUndefined();
    expect(ctl.state().active).toBe(false);
    expect(log.some((l) => l.startsWith("say Annotation impossible"))).toBe(true);
  });
  it("replaceAnnotation qui lève : exit ne rejette pas, avis, onglet d'origine montré", async () => {
    const { ctl, deps, log } = setup({ draw: async (b) => new Uint8Array([...b, 1]) });
    (deps.replaceAnnotation as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("remplacement"));
    await ctl.enter();
    await expect(ctl.exit()).resolves.toBeUndefined();
    expect(log.some((l) => l.startsWith("say Annotation impossible"))).toBe(true);
    expect(log).toContain("show t1");
  });
  it("demande de sortie alors que la principale n'est plus en annotation : annotate est quand même cachée", async () => {
    const { ctl, windows } = setup();
    await ctl.enter();
    await ctl.exit();
    const leaves = () => windows.log.filter((l) => l === "leave").length;
    const before = leaves();
    windows.requestExit();
    await new Promise((r) => setTimeout(r, 0));
    expect(leaves()).toBe(before + 1);
  });
  it("onChange : prévenu à l'entrée et à la sortie", async () => {
    const { ctl } = setup();
    const seen: boolean[] = [];
    ctl.onChange(() => seen.push(ctl.state().active));
    await ctl.enter();
    await ctl.exit();
    expect(seen).toContain(true);
    expect(seen.at(-1)).toBe(false);
  });
});

describe("hôte de barre distant (P21)", () => {
  const local = (): ToolbarHost & { calls: string[] } => {
    const calls: string[] = [];
    const rec = (n: string) => (...a: unknown[]) => void calls.push(`${n} ${JSON.stringify(a)}`);
    return { calls, setTool: rec("setTool"), runAction: rec("runAction"), dropFiles: rec("dropFiles"), setMode: rec("setMode"), tableFill: rec("tableFill"), fillColor: rec("fillColor"), fillTolerance: rec("fillTolerance"), textFormat: rec("textFormat"), selection: rec("selection"), imagePanel: rec("imagePanel") };
  };
  it("OI77 : « Reconnaître le texte » n'est ni transmis ni rejoué en annotation (le bureau n'a pas de page à lire)", () => {
    const sent: AnnotationCommand[] = [];
    const l = local();
    const h = createRemoteToolbarHost((m) => sent.push(m), l, ANNOTATION_REMOTE_ACTIONS);
    h.runAction("recognize-text");
    expect(sent).toEqual([]);
    expect(l.calls).toEqual([]);
  });
  it("OJ85 (déc. 4, 8) : la rangée Gomme et Effacer la page sont rejouées dans la fenêtre d'annotation", () => {
    const sent: AnnotationCommand[] = [];
    const l = local();
    const h = createRemoteToolbarHost((m) => sent.push(m), l, ANNOTATION_REMOTE_ACTIONS);
    for (const id of ["eraser-part", "eraser-whole", "page-clear"]) h.runAction(id);
    expect(sent).toEqual([
      { kind: "runAction", id: "eraser-part" },
      { kind: "runAction", id: "eraser-whole" },
      { kind: "runAction", id: "page-clear" },
    ]);
    expect(l.calls).toEqual([]);
  });
  it("outils, préréglages, pot, format et actions transmises → send ; actions de la principale → local ; autres ignorées", () => {
    const sent: AnnotationCommand[] = [];
    const l = local();
    const h = createRemoteToolbarHost((m) => sent.push(m), l, ANNOTATION_REMOTE_ACTIONS);
    h.setTool("pen", "rouge");
    h.setTool("select");
    h.fillColor(null);
    h.fillTolerance(12);
    h.textFormat({ type: "bold" });
    h.runAction("undo");
    h.runAction("desktop-annotation");
    h.runAction("file-save");
    h.dropFiles([png], null);
    h.selection("copy");
    expect(sent).toEqual([
      { kind: "setTool", tool: "pen", preset: "rouge" },
      { kind: "setTool", tool: "select" },
      { kind: "fillColor", color: null },
      { kind: "fillTolerance", value: 12 },
      { kind: "textFormat", action: { type: "bold" } },
      { kind: "runAction", id: "undo" },
    ]);
    expect(l.calls).toEqual([`runAction ["desktop-annotation"]`, `dropFiles [[${JSON.stringify(png)}],null]`]);
  });
  it("design-l4 (L4-9) : pointer reste dans la fenêtre principale (hôte local), rien n'est envoyé à annotate", () => {
    const sent: AnnotationCommand[] = [];
    const pointer = vi.fn();
    const h = createRemoteToolbarHost((m) => sent.push(m), { ...local(), pointer }, ANNOTATION_REMOTE_ACTIONS);
    h.pointer?.("mouse");
    expect(pointer).toHaveBeenCalledWith("mouse");
    expect(sent).toEqual([]);
  });
});

describe("relance en mode compatibilité (P16)", () => {
  it("Wayland et profil « Annotation au démarrage » : question ; oui → relaunch", async () => {
    const ask = vi.fn(async () => true);
    const relaunch = vi.fn(async () => undefined);
    expect(await offerCompatRelaunch({ supported: false, reason: "wayland", screens: 1 }, "desktop-annotation", ask, relaunch)).toBe(true);
    expect(ask).toHaveBeenCalledWith(RELAUNCH_QUESTION);
    expect(relaunch).toHaveBeenCalledTimes(1);
  });
  it("non → pas de relance ; tableau ou capacité présente → aucune question", async () => {
    const relaunch = vi.fn(async () => undefined);
    expect(await offerCompatRelaunch({ supported: false, reason: "wayland", screens: 1 }, "desktop-annotation", async () => false, relaunch)).toBe(false);
    const ask = vi.fn(async () => true);
    await offerCompatRelaunch({ supported: false, reason: "wayland", screens: 1 }, "board", ask, relaunch);
    await offerCompatRelaunch({ supported: true, reason: null, screens: 1 }, "desktop-annotation", ask, relaunch);
    expect(ask).not.toHaveBeenCalled();
    expect(relaunch).not.toHaveBeenCalled();
  });
});

describe("contrôleur d'annotation (C11b : figer, envoyer)", () => {
  const shot: CaptureOutcome = { ok: true, image: { blob: new Blob([new Uint8Array([1])], { type: "image/png" }), width: 640, height: 360 } };
  const flush = () => new Promise((r) => setTimeout(r, 0));
  it("entrée vivante, document sans fond : document reçu comme en C11a, opaque faux, aucune capture", async () => {
    const { ctl, windows } = setup();
    await ctl.enter();
    expect(windows.opaque()).toBe(false);
    expect(windows.captures()).toBe(0);
    expect(windows.received()).toEqual(new Uint8Array([5, 6, 7]));
    expect(ctl.state()).toMatchObject({ active: true, frozen: false, live: true, sendTarget: "origin" });
  });
  it("Envoyer au tableau (vivant) : capture avant la collecte, sortie, sendCapture vers l'origine, avis « envoyé au tableau : page 2 » (P7, P12)", async () => {
    const view = { page: 0, matrix: [2, 0, 0, 2, 0, 0] as const };
    const { ctl, windows, deps, log } = setup({ capture: shot, view });
    await ctl.enter();
    await ctl.send("origin");
    expect(windows.log.indexOf("capture")).toBeGreaterThan(-1);
    expect(windows.log.indexOf("capture")).toBeLessThan(windows.log.indexOf("collect"));
    expect(deps.sendCapture).toHaveBeenCalledTimes(1);
    expect(deps.sendCapture).toHaveBeenCalledWith({ to: "origin", origin: "t1", image: shot.ok ? shot.image : null, view, frozen: false });
    expect(ctl.state().active).toBe(false);
    expect(log.indexOf("show t1")).toBeLessThan(log.indexOf("send origin t1 image"));
    expect(log.at(-1)).toBe("say envoyé au tableau : page 2");
    expect(deps.say).toHaveBeenLastCalledWith("envoyé au tableau : page 2", "info"); // OF6 : icône d'information
  });
  it("Envoyer dans un nouvel onglet : cible « new » (P5)", async () => {
    const { ctl, deps } = setup({ capture: shot });
    await ctl.enter();
    await ctl.send("new");
    expect(deps.sendCapture).toHaveBeenCalledWith(expect.objectContaining({ to: "new" }));
  });
  it("profil « Annotation au démarrage » : « Envoyer au tableau » va dans un nouvel onglet ; sendTarget « new » (P6, Q2)", async () => {
    const { ctl, deps } = setup({ capture: shot, startMode: "desktop-annotation" });
    await ctl.enter();
    expect(ctl.state().sendTarget).toBe("new");
    await ctl.send("origin");
    expect(deps.sendCapture).toHaveBeenCalledWith(expect.objectContaining({ to: "new" }));
  });
  it("origine = onglet d'annotation : nouvel onglet (P6)", async () => {
    const { ctl, deps } = setup({ capture: shot, originKind: "annotation" });
    await ctl.enter();
    expect(ctl.state().sendTarget).toBe("new");
    await ctl.send("origin");
    expect(deps.sendCapture).toHaveBeenCalledWith(expect.objectContaining({ to: "new" }));
  });
  it("capture refusée : page blanche (image null), avis de refus puis avis d'envoi (P10)", async () => {
    const { ctl, deps, log } = setup({ capture: { ok: false, reason: "denied" } });
    await ctl.enter();
    await ctl.send("origin");
    expect(deps.sendCapture).toHaveBeenCalledWith(expect.objectContaining({ image: null }));
    const says = log.filter((l) => l.startsWith("say "));
    expect(says).toEqual([
      "say capture du bureau impossible (autorisation “Enregistrement de l'écran” refusée : l'accorder dans Réglages Système › Confidentialité et sécurité, puis relancer RoomBoard) : page à fond blanc",
      "say envoyé au tableau : page 2",
    ]);
  });
  it("rien à envoyer : sendCapture rend null → ni avis de capture ni avis d'envoi (P11)", async () => {
    const { ctl, log } = setup({ capture: { ok: false, reason: "wayland" }, sent: null });
    await ctl.enter();
    await ctl.send("origin");
    expect(log.some((l) => l.startsWith("say capture") || l.startsWith("say envoyé"))).toBe(false);
    expect(ctl.state().active).toBe(false);
  });
  it("Envoyer, collecte sans réponse (vivant) : aucune page envoyée, l'avis d'encre perdue reste seul (relecture du plan)", async () => {
    vi.useFakeTimers();
    const { ctl, deps, log } = setup({ capture: shot, mute: true });
    await ctl.enter();
    const done = ctl.send("origin");
    await vi.advanceTimersByTimeAsync(5000);
    await done;
    expect(ctl.state().active).toBe(false);
    expect(deps.sendCapture).not.toHaveBeenCalled();
    expect(log.filter((l) => l.startsWith("say "))).toEqual([`say ${INK_LOST_MESSAGE}`]);
    expect(log).toContain("show t1");
  });
  it("Envoyer, réponse illisible (figé) : aucune page envoyée, l'avis d'encre perdue reste seul (relecture du plan)", async () => {
    const { ctl, windows, deps, log } = setup({ capture: shot });
    await ctl.enter();
    await ctl.freeze();
    windows.collect = async () => null;
    await ctl.send("origin");
    expect(ctl.state().active).toBe(false);
    expect(deps.sendCapture).not.toHaveBeenCalled();
    expect(log.filter((l) => l.startsWith("say "))).toEqual([`say ${INK_LOST_MESSAGE}`]);
  });
  it("Envoyer, document rendu sans vue : la page part quand même, vue null (P13)", async () => {
    const { ctl, deps, log } = setup({ capture: shot });
    await ctl.enter();
    await ctl.send("origin");
    expect(deps.sendCapture).toHaveBeenCalledWith(expect.objectContaining({ to: "origin", view: null }));
    expect(log.at(-1)).toBe("say envoyé au tableau : page 2");
  });
  it("Figer le bureau : capture, collecte, fond posé sur la page rendue, document rechargé opaque ; état figé (P14, P16)", async () => {
    const { ctl, windows, log } = setup({ capture: shot, view: { page: 1, matrix: [1, 0, 0, 1, 0, 0] } });
    await ctl.enter();
    await ctl.freeze();
    const w = windows.log;
    expect(w.indexOf("capture")).toBeLessThan(w.indexOf("collect"));
    expect(w.indexOf("collect")).toBeLessThan(w.indexOf("load opaque"));
    expect(log).toContain("backdrop 640x360 1");
    expect(ctl.state()).toMatchObject({ active: true, frozen: true });
    expect(windows.opaque()).toBe(true);
  });
  it("figé : Sélection ne coupe jamais le clic, aucun pointer mouse (P15)", async () => {
    const { ctl, windows } = setup({ capture: shot });
    await ctl.enter();
    await ctl.freeze();
    ctl.command({ kind: "setTool", tool: "select" });
    await flush();
    expect(ctl.state().pointer).toBe("mouse");
    expect(windows.log.filter((l) => l === "pointer mouse")).toHaveLength(0);
  });
  it("Bureau vivant : fond retiré, document rechargé transparent, pointeur rendu ; aucune nouvelle capture (P16)", async () => {
    const { ctl, windows, log } = setup({ capture: shot });
    await ctl.enter();
    await ctl.freeze();
    ctl.command({ kind: "setTool", tool: "select" });
    await flush();
    const before = windows.sent.length;
    await ctl.freeze();
    expect(windows.captures()).toBe(1);
    // Revue B : la session rechargée repart sur Sélection, pas sur le stylo par défaut d'`annotate`.
    expect(windows.sent.slice(before)).toEqual([{ kind: "setTool", tool: "select" }]);
    expect(log.some((l) => l.startsWith("backdrop null"))).toBe(true);
    expect(windows.log).toContain("load transparent");
    expect(windows.log.at(-1)).toBe("pointer mouse");
    expect(ctl.state().frozen).toBe(false);
  });
  it("Figer en échec (vivant) : avis, reste vivant, aucune collecte (P16)", async () => {
    const { ctl, windows, log } = setup({ capture: { ok: false, reason: "failed" } });
    await ctl.enter();
    await ctl.freeze();
    expect(windows.log).not.toContain("collect");
    expect(ctl.state().frozen).toBe(false);
    expect(log).toContain("say capture du bureau impossible (échec de la capture) : page à fond blanc");
  });
  it("figé, Envoyer : aucune nouvelle capture, vue identité sur la page rendue, fond de l'annotation (P13)", async () => {
    const { ctl, windows, deps } = setup({ capture: shot, view: { page: 1, matrix: [2, 0, 0, 2, 5, 5] } });
    await ctl.enter();
    await ctl.freeze();
    await ctl.send("origin");
    expect(windows.captures()).toBe(1);
    expect(deps.sendCapture).toHaveBeenCalledWith({ to: "origin", origin: "t1", image: null, view: { page: 1, matrix: [1, 0, 0, 1, 0, 0] }, frozen: true });
  });
  it("réentrée figée quand la page d'annotation a un fond (P17)", async () => {
    const { ctl, windows } = setup({ backdrop: true });
    await ctl.enter();
    expect(windows.opaque()).toBe(true);
    expect(windows.captures()).toBe(0);
    expect(ctl.state().frozen).toBe(true);
  });
  it("repli sans transparence : l'entrée capture, pose le fond, entre opaque ; live faux ; « Recapturer » recapture (P18)", async () => {
    const { ctl, windows, log } = setup({ capture: shot, transparent: false });
    await ctl.enter();
    expect(windows.captures()).toBe(1);
    expect(log).toContain("backdrop 640x360 0"); // revue A : page 0, celle qu'annotate montre en entrant
    expect(windows.opaque()).toBe(true);
    expect(ctl.state()).toMatchObject({ live: false, frozen: true });
    await ctl.freeze();
    expect(windows.captures()).toBe(2);
    expect(windows.log.at(-2)).toBe("load opaque");
    expect(ctl.state().frozen).toBe(true);
  });
  it("repli, capture en échec : entrée figée blanche, avis, aucun fond posé (P18)", async () => {
    const { ctl, windows, log } = setup({ capture: { ok: false, reason: "failed" }, transparent: false });
    await ctl.enter();
    expect(windows.opaque()).toBe(true);
    expect(log.some((l) => l.startsWith("backdrop"))).toBe(false);
    expect(log).toContain("say capture du bureau impossible (échec de la capture) : page à fond blanc");
  });
  it("Review : double clic sur « Envoyer au tableau » : une seule capture, une seule page, aucun rejet (RF1, P3, P7)", async () => {
    const { ctl, windows, deps } = setup({ capture: shot });
    await ctl.enter();
    await expect(Promise.all([ctl.send("origin"), ctl.send("origin")])).resolves.toBeDefined();
    expect(windows.captures()).toBe(1);
    expect(deps.sendCapture).toHaveBeenCalledTimes(1);
  });
  const changed = async (b: Uint8Array) => new Uint8Array([...b, 1]);
  it.each([
    ["exception", (f: ReturnType<typeof vi.fn>) => f.mockRejectedValueOnce(new Error("remplacement")), ["say Annotation impossible : remplacement"]],
    ["false", (f: ReturnType<typeof vi.fn>) => f.mockResolvedValueOnce(false), []],
  ] as const)("Envoyer, remplacement en échec (%s) : sendCapture non appelé, seul l'avis d'échec reste (revue)", async (_, fail, says) => {
    const { ctl, deps, log } = setup({ capture: shot, draw: changed });
    fail(deps.replaceAnnotation as ReturnType<typeof vi.fn>);
    await ctl.enter();
    await expect(ctl.send("origin")).resolves.toBeUndefined();
    expect(deps.replaceAnnotation).toHaveBeenCalledTimes(1);
    expect(deps.sendCapture).not.toHaveBeenCalled();
    expect(log.filter((l) => l.startsWith("say "))).toEqual(says);
    expect(ctl.state().active).toBe(false);
    expect(log).toContain("show t1");
  });
  it("repli, capture en échec sur une page à fond : fond retiré avant l'envoi du document, figé blanc et opaque, avis (P18, revue)", async () => {
    const { ctl, windows, deps, log } = setup({ capture: { ok: false, reason: "failed" }, transparent: false, backdrop: true });
    await ctl.enter();
    expect(log).toContain("backdrop null 0"); // revue A : page 0
    const removed = (deps.setAnnotationBackdrop as ReturnType<typeof vi.fn>).mock.invocationCallOrder[0]!;
    expect(removed).toBeLessThan((deps.encodeTab as ReturnType<typeof vi.fn>).mock.invocationCallOrder[0]!);
    expect(windows.opaque()).toBe(true);
    expect(ctl.state()).toMatchObject({ active: true, frozen: true });
    expect(log).toContain("say capture du bureau impossible (échec de la capture) : page à fond blanc");
  });
  it("Figer, remplacement refusé (false) : ni fond posé ni rechargement, reste vivant, les traits restent dans annotate (revue)", async () => {
    const { ctl, windows, deps, log } = setup({ capture: shot, draw: changed });
    (deps.replaceAnnotation as ReturnType<typeof vi.fn>).mockResolvedValueOnce(false);
    await ctl.enter();
    await ctl.freeze();
    expect(deps.replaceAnnotation).toHaveBeenCalledTimes(1);
    expect(log.some((l) => l.startsWith("backdrop"))).toBe(false);
    expect(windows.log.some((l) => l.startsWith("load"))).toBe(false);
    expect(ctl.state()).toMatchObject({ active: true, frozen: false });
    expect(windows.opaque()).toBe(false);
  });
  it("double clic sur « Figer le bureau » : un seul figé, aucun dé-figé ; le clic suivant rend le bureau vivant (revue)", async () => {
    const { ctl, windows } = setup({ capture: shot });
    await ctl.enter();
    await expect(Promise.all([ctl.freeze(), ctl.freeze()])).resolves.toBeDefined();
    expect(windows.captures()).toBe(1);
    expect(windows.log.filter((l) => l.startsWith("load"))).toEqual(["load opaque"]);
    expect(ctl.state().frozen).toBe(true);
    expect(windows.opaque()).toBe(true);
    await ctl.freeze();
    expect(ctl.state().frozen).toBe(false);
    expect(windows.log.filter((l) => l.startsWith("load"))).toEqual(["load opaque", "load transparent"]);
  });
  it("revue A : repli sans transparence, le fond capturé va sur la page 0 (celle qu'annotate montre), jamais sur la page montrée de l'onglet", async () => {
    const { ctl, log } = setup({ capture: shot, transparent: false });
    await ctl.enter();
    expect(log.filter((l) => l.startsWith("backdrop"))).toEqual(["backdrop 640x360 0"]);
  });
  it("revue A : vivant, capture en échec, Envoyer : demande non figée (fond blanc, jamais le fond de la page de la vue)", async () => {
    const { ctl, deps } = setup({ capture: { ok: false, reason: "failed" } });
    await ctl.enter();
    await ctl.send("origin");
    expect(deps.sendCapture).toHaveBeenCalledWith(expect.objectContaining({ image: null, frozen: false }));
  });
  it("revue B : Figer recharge le document ; l'outil de dessin choisi est renvoyé à la session rechargée", async () => {
    const { ctl, windows } = setup({ capture: shot });
    await ctl.enter();
    ctl.command({ kind: "setTool", tool: "highlighter" });
    await flush();
    const before = windows.sent.length;
    await ctl.freeze();
    expect(windows.sent.slice(before)).toEqual([{ kind: "setTool", tool: "highlighter" }]);
    expect(ctl.state()).toMatchObject({ frozen: true, pointer: "draw" });
  });
  it("revue D : repli, fond refusé par le cœur : entrée figée blanche avec l'avis de capture impossible", async () => {
    const { ctl, windows, deps, log } = setup({ capture: shot, transparent: false });
    (deps.setAnnotationBackdrop as ReturnType<typeof vi.fn>).mockResolvedValueOnce(false);
    await ctl.enter();
    expect(windows.opaque()).toBe(true);
    expect(ctl.state()).toMatchObject({ active: true, frozen: true });
    expect(log).toContain("say capture du bureau impossible (échec de la capture) : page à fond blanc");
  });
  it("revue D : Figer, fond refusé par le cœur : figé blanc avec l'avis de capture impossible", async () => {
    const { ctl, deps, log } = setup({ capture: shot });
    await ctl.enter();
    (deps.setAnnotationBackdrop as ReturnType<typeof vi.fn>).mockResolvedValueOnce(false);
    await ctl.freeze();
    expect(ctl.state().frozen).toBe(true);
    expect(log).toContain("say capture du bureau impossible (échec de la capture) : page à fond blanc");
  });
  it("revue D : Figer, rechargement en échec après la pose : le fond posé est retiré, avis d'échec, reste vivant", async () => {
    const { ctl, windows, log } = setup({ capture: shot, view: { page: 1, matrix: [1, 0, 0, 1, 0, 0] } });
    await ctl.enter();
    vi.spyOn(windows, "load").mockRejectedValueOnce(new Error("rechargement"));
    await ctl.freeze();
    expect(log.slice(-3)).toEqual(["backdrop 640x360 1", "backdrop null 1", "say Annotation impossible : rechargement"]);
    expect(ctl.state().frozen).toBe(false);
  });
  /** Modèle du moteur d'`annotate` (toolbar-host.ts, rejeu d'annotation-page.ts) : ce que les commandes y règlent. */
  function engineAfter(cmds: readonly AnnotationCommand[]) {
    const e: { tool: string; style: string | null; fill: string | null; tolerance: number | null } = { tool: "pen", style: null, fill: null, tolerance: null };
    for (const m of cmds) {
      if (m.kind === "setTool") {
        if (m.preset !== undefined && m.tool === "fill") e.fill = `préréglage ${m.preset}`;
        else if (m.preset !== undefined) e.style = `${m.tool} ${m.preset}`;
        e.tool = m.tool;
      } else if (m.kind === "fillColor") e.fill = String(m.color);
      else if (m.kind === "fillTolerance") e.tolerance = m.value;
    }
    return e;
  }
  const settings: readonly AnnotationCommand[] = [
    { kind: "setTool", tool: "pen", preset: "rouge" },
    { kind: "fillTolerance", value: 30 },
    { kind: "setTool", tool: "fill", preset: "bleu" },
    { kind: "fillColor", color: "#00ff00" },
  ];
  it("revue T16 : Figer recharge `annotate` avec le style du stylo, la couleur et la tolérance du pot choisis (pas leurs défauts)", async () => {
    const { ctl, windows } = setup({ capture: shot });
    await ctl.enter();
    for (const m of settings) ctl.command(m);
    await flush();
    const wanted = engineAfter(windows.sent);
    expect(wanted).toEqual({ tool: "fill", style: "pen rouge", fill: "#00ff00", tolerance: 30 });
    const before = windows.sent.length;
    await ctl.freeze();
    expect(windows.log).toContain("load opaque");
    expect(engineAfter(windows.sent.slice(before))).toEqual(wanted);
  });
  it("revue T16 : préréglage stylo rouge, Figer, retour au stylo : le stylo de la session rechargée reste rouge", async () => {
    const { ctl, windows } = setup({ capture: shot });
    await ctl.enter();
    ctl.command({ kind: "setTool", tool: "pen", preset: "rouge" });
    ctl.command({ kind: "setTool", tool: "eraser" });
    ctl.command({ kind: "setTool", tool: "pen" });
    await flush();
    const before = windows.sent.length;
    await ctl.freeze();
    expect(engineAfter(windows.sent.slice(before))).toEqual({ tool: "pen", style: "pen rouge", fill: null, tolerance: null });
  });
  it("revue T16 : réentrée, la nouvelle session d'`annotate` reçoit les réglages de la précédente", async () => {
    const { ctl, windows } = setup();
    await ctl.enter();
    for (const m of settings) ctl.command(m);
    await flush();
    const wanted = engineAfter(windows.sent);
    await ctl.exit();
    const before = windows.sent.length;
    await ctl.enter();
    expect(engineAfter(windows.sent.slice(before))).toEqual(wanted);
  });
  it("revue T16 : « Recapturer » sans transparence, rechargement en échec : le fond reste posé (jamais d'onglet sans fond), reste figé", async () => {
    const { ctl, windows, log } = setup({ capture: shot, transparent: false, view: { page: 1, matrix: [1, 0, 0, 1, 0, 0] } });
    await ctl.enter();
    vi.spyOn(windows, "load").mockRejectedValueOnce(new Error("rechargement"));
    await ctl.freeze();
    expect(log.slice(-2)).toEqual(["backdrop 640x360 1", "say Annotation impossible : rechargement"]);
    expect(log.some((l) => l.startsWith("backdrop null"))).toBe(false);
    expect(ctl.state()).toMatchObject({ active: true, frozen: true });
  });
  it("revue T16 : repli, fond refusé par le cœur sur une page à fond : l'ancien fond est retiré, comme l'avis le dit", async () => {
    const { ctl, deps, log } = setup({ capture: shot, transparent: false, backdrop: true });
    (deps.setAnnotationBackdrop as ReturnType<typeof vi.fn>).mockResolvedValueOnce(false);
    await ctl.enter();
    expect(log.slice(-2)).toEqual(["backdrop null 0", "say capture du bureau impossible (échec de la capture) : page à fond blanc"]);
    expect(ctl.state()).toMatchObject({ active: true, frozen: true });
  });
  it("revue T16 : « Recapturer », fond refusé par le cœur : l'ancien fond de la page est retiré, comme l'avis le dit", async () => {
    const { ctl, deps, log } = setup({ capture: shot, transparent: false, view: { page: 1, matrix: [1, 0, 0, 1, 0, 0] } });
    await ctl.enter();
    (deps.setAnnotationBackdrop as ReturnType<typeof vi.fn>).mockResolvedValueOnce(false);
    await ctl.freeze();
    expect(log.slice(-2)).toEqual(["backdrop null 1", "say capture du bureau impossible (échec de la capture) : page à fond blanc"]);
    expect(ctl.state().frozen).toBe(true);
  });
});

describe("contrôleur d'annotation (design-l4 : bascule, cadre, avis)", () => {
  const tools = (sent: readonly AnnotationCommand[]): string[] => sent.flatMap((m) => (m.kind === "setTool" ? [m.tool] : []));
  it("L4-9 : pointer(mode) en file ; un mode déjà présent est sans effet ; double clic sur « Dessin » : reste en dessin", async () => {
    const { ctl, windows } = setup();
    await ctl.enter();
    ctl.command({ kind: "setTool", tool: "rect" });
    await Promise.all([ctl.pointer("mouse"), ctl.pointer("mouse")]);
    expect(ctl.state().pointer).toBe("mouse");
    expect(tools(windows.sent)).toEqual(["pen", "rect", "select"]);
    await Promise.all([ctl.pointer("draw"), ctl.pointer("draw")]);
    expect(ctl.state().pointer).toBe("draw");
    expect(tools(windows.sent)).toEqual(["pen", "rect", "select", "rect"]);
  });
  it("L4-9 : hors annotation, pointer ne fait rien", async () => {
    const { ctl, windows } = setup();
    await ctl.pointer("mouse");
    expect(windows.sent).toEqual([]);
    expect(ctl.state().pointer).toBe("draw");
  });
  it("L4-13 : frame lu à l'entrée puis au rechargement de « Figer » ; publié par le faux hôte", async () => {
    let on = false;
    const ds: Record<string, string | undefined> = {};
    const { ctl, windows } = setup({ dataset: ds, frame: () => on });
    await ctl.enter();
    expect([windows.frame(), ds["annotationCadre"]]).toEqual([false, "0"]);
    on = true;
    await ctl.freeze();
    expect(windows.log).toContain("load opaque");
    expect([windows.frame(), ds["annotationCadre"]]).toEqual([true, "1"]);
  });
  it("L4-13 : sans dépendance frame, la charge n'a pas le champ : cadre affiché", async () => {
    const { ctl, windows } = setup();
    await ctl.enter();
    expect(windows.frame()).toBe(true);
  });
  it("L4-13 : sans dépendance frame, enter et load du contrôleur ne portent pas le champ (patron opaque, jamais « ?? true »)", async () => {
    const { ctl, windows } = setup();
    const enter = vi.spyOn(windows, "enter");
    const load = vi.spyOn(windows, "load");
    await ctl.enter();
    await ctl.freeze();
    expect(enter).toHaveBeenCalledTimes(1);
    expect(load).toHaveBeenCalledTimes(1);
    expect(enter.mock.calls[0]![0]).not.toHaveProperty("frame");
    expect(load.mock.calls[0]![0]).not.toHaveProperty("frame");
  });
  it("OG25 : palmEraser lu à l'entrée puis au rechargement de « Figer » ; relayé par le faux hôte", async () => {
    let on = false;
    const { ctl, windows } = setup({ palmEraser: () => on });
    await ctl.enter();
    expect(windows.palmEraser()).toBe(false);
    on = true;
    await ctl.freeze();
    expect(windows.log).toContain("load opaque");
    expect(windows.palmEraser()).toBe(true);
  });
  it("OG25 : sans dépendance palmEraser, enter et load ne portent pas le champ ; le faux hôte lit « active »", async () => {
    const { ctl, windows } = setup();
    const enter = vi.spyOn(windows, "enter");
    const load = vi.spyOn(windows, "load");
    await ctl.enter();
    await ctl.freeze();
    expect(enter.mock.calls[0]![0]).not.toHaveProperty("palmEraser");
    expect(load.mock.calls[0]![0]).not.toHaveProperty("palmEraser");
    expect(windows.palmEraser()).toBe(true);
  });
  it("L4-16 : avec sent, l'envoi réussi appelle sent(page) et ne dit plus l'avis d'envoi ; l'avis d'échec de capture reste dit", async () => {
    const pages: number[] = [];
    const { ctl, deps, log } = setup({ capture: { ok: false, reason: "denied" }, onSent: (p) => void pages.push(p) });
    await ctl.enter();
    await ctl.send("origin");
    expect(pages).toEqual([2]);
    expect(log.at(-1)).toBe(`say ${captureFailedMessage("denied")}`);
    expect(vi.mocked(deps.say).mock.calls.map((c) => c[0])).not.toContain(sentToBoardMessage(2));
  });
  it("L4-16 : rien envoyé (sendCapture null) : sent n'est pas appelé", async () => {
    const pages: number[] = [];
    const { ctl } = setup({ sent: null, onSent: (p) => void pages.push(p) });
    await ctl.enter();
    await ctl.send("origin");
    expect(pages).toEqual([]);
  });
});

describe("réponse d'annotation en retard (OS4, W2-5, R8-7)", () => {
  /** Séance quittée sans réponse sous 5 s ; `answer` envoie la réponse tardive. */
  async function lateExit() {
    vi.useFakeTimers();
    const s = setup();
    let version = 3;
    const recovered: number[] = [];
    s.deps.annotationVersion = () => version;
    s.deps.openRecovered = async (b) => { recovered.push(b.length); return true; };
    let answer!: (r: Returned | null) => void;
    s.windows.collect = () => new Promise((r) => { answer = r; });
    await s.ctl.enter();
    const done = s.ctl.exit();
    await vi.advanceTimersByTimeAsync(5000);
    await done;
    expect(s.deps.say).toHaveBeenCalledWith(INK_LOST_MESSAGE);
    return { ...s, recovered, edit: () => { version += 1; }, answer: async (r: Returned | null) => { answer(r); await vi.advanceTimersByTimeAsync(0); } };
  }
  const ink: Returned = { bytes: new Uint8Array([1, 2, 3, 4]), changed: true };
  const entries = (l: readonly string[]): number => l.filter((x) => x.startsWith("enter")).length;

  it("l'encre arrivée après le délai revient dans l'onglet d'annotation", async () => {
    const s = await lateExit();
    await s.answer(ink);
    expect(s.deps.replaceAnnotation).toHaveBeenCalledWith(ink.bytes);
    expect(s.deps.say).toHaveBeenLastCalledWith(INK_BACK_MESSAGE, "info");
  });
  it("onglet modifié entre-temps : l'encre s'ouvre à part, rien n'est écrasé", async () => {
    const s = await lateExit();
    s.edit();
    await s.answer(ink);
    expect(s.deps.replaceAnnotation).not.toHaveBeenCalled();
    expect(s.recovered).toEqual([4]);
    expect(s.deps.say).toHaveBeenLastCalledWith(INK_BACK_TAB_MESSAGE, "info");
  });
  it("nouvel onglet pendant une entrée : l'onglet d'origine reste celui de la leçon", async () => {
    const s = await lateExit();
    s.edit();
    s.deps.openRecovered = async () => { s.setActive("RECUPERE"); return true; };
    const again = s.ctl.enter();
    await vi.advanceTimersByTimeAsync(0);
    await s.answer(ink);
    await again;
    expect(s.ctl.state().active).toBe(true);
    expect(s.deps.activeTabId()).toBe("t1");
    s.setActive("ANN");
    const out = s.ctl.exit();
    await vi.advanceTimersByTimeAsync(5000);
    await out;
    expect(s.deps.showTab).toHaveBeenLastCalledWith("t1"); // l'origine relue à la sortie
  });
  it("nouvel onglet refusé (12 ouverts) : l'encre est gardée et rangée à l'essai suivant", async () => {
    const s = await lateExit();
    s.edit();
    let full = true;
    s.deps.openRecovered = async (b) => { if (full) return false; s.recovered.push(b.length); return true; };
    await s.answer(ink);
    expect(s.recovered).toEqual([]);
    full = false;
    const again = s.ctl.enter();
    await vi.advanceTimersByTimeAsync(0);
    await again;
    expect([s.recovered, s.ctl.state().active]).toEqual([[4], true]);
  });
  it("nouvelle entrée : attend la réponse, la range, puis entre avec le bon document", async () => {
    const s = await lateExit();
    const again = s.ctl.enter();
    await vi.advanceTimersByTimeAsync(1000);
    expect(entries(s.windows.log)).toBe(1);
    await s.answer(ink);
    await again;
    expect(entries(s.windows.log)).toBe(2);
    expect(s.log.filter((l) => l.startsWith("replace"))).toEqual(["replace 4"]);
  });
  it("toujours sans réponse : une entrée refusée avec un avis, la suivante passe", async () => {
    const s = await lateExit();
    const again = s.ctl.enter();
    await vi.advanceTimersByTimeAsync(5000);
    await again;
    expect([entries(s.windows.log), s.ctl.state().active]).toEqual([1, false]);
    expect(s.deps.say).toHaveBeenLastCalledWith(INK_PENDING_MESSAGE);
    const third = s.ctl.enter();
    await vi.advanceTimersByTimeAsync(5000);
    await third;
    expect(entries(s.windows.log)).toBe(2);
  });
  it("réponse sans changement ou illisible : rien de remplacé, aucun avis de plus", async () => {
    for (const r of [{ ...ink, changed: false }, null]) {
      const s = await lateExit();
      const said = vi.mocked(s.deps.say).mock.calls.length;
      await s.answer(r);
      expect(s.deps.replaceAnnotation).not.toHaveBeenCalled();
      expect(vi.mocked(s.deps.say).mock.calls.length).toBe(said);
      vi.useRealTimers();
    }
  });
});

describe("OR90 (W2-9) : Figer interrompu après la collecte", () => {
  it("collecte sans réponse : avis propre à « Figer », jamais une encre perdue", async () => {
    vi.useFakeTimers();
    const { ctl, deps, log } = setup({ capture: { ok: true, image: { blob: new Blob(), width: 640, height: 360 } }, mute: true });
    await ctl.enter();
    const done = ctl.freeze();
    await vi.advanceTimersByTimeAsync(5000);
    await done;
    expect(deps.say).not.toHaveBeenCalledWith(INK_LOST_MESSAGE);
    expect(log.filter((l) => l.startsWith("say "))).toEqual(["say Figer sans effet : l'annotation n'a pas répondu à temps, l'encre est toujours là"]);
    vi.useRealTimers();
  });

  it("remplacement refusé : « resume » est envoyé à annotate, qui reprend son sondage", async () => {
    const { ctl, windows, deps } = setup({ capture: { ok: true, image: { blob: new Blob(), width: 640, height: 360 } }, draw: async (b) => new Uint8Array([...b, 1]) });
    (deps.replaceAnnotation as ReturnType<typeof vi.fn>).mockResolvedValueOnce(false);
    await ctl.enter();
    const before = windows.sent.length;
    await ctl.freeze();
    expect(windows.sent.slice(before)).toEqual([{ kind: "resume" }]);
  });
});
