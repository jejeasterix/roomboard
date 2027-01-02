import { describe, expect, it, vi } from "vitest";
import { CoreLostError } from "../core/panic";
import { installCrashNotice, type CrashTarget } from "../ui/crash-notice";
import { currentToast, clearToast, showNotice } from "../ui/toast";
import { buildReport, countBoard, createErrorLog, framesOf, reportName, type ReportContext } from "./crash-report";

const ORIGIN = "http://tauri.localhost";
const SECRETS = ["C:\\Users\\mdurand\\Documents\\Classe de Léa\\évaluation.roomboard", "Marie Durand", "https://ent.college.test/notes?jeton=s3cr3t", "marie.durand@college.test"];
const failed = (Kind: ErrorConstructor, message: string, stack: string): Error => {
  const e = new Kind(message);
  e.stack = `${e.name}: ${message}\n${stack}`;
  return e;
};
const STACK = `    at Object.Marie (${ORIGIN}/assets/index-Ab1_x.js:12:345)\n    at ${ORIGIN}/assets/index-Ab1_x.js:1:2\n    at https://ent.college.test/Marie.js:3:4\n    at wasm://wasm/00ab12:wasm-function[77]:0x1f2`;
const ctx = (over: Partial<ReportContext> = {}): ReportContext => ({
  version: "0.1.6", platform: "windows", userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Edg/131.0", language: "fr-FR",
  viewport: [1280, 720], screen: [1920, 1080, 1.5], tool: () => "Stylo", board: () => ({ pages: 3, kinds: [["traits", 12], ["textes", 2]] }), ...over,
});

describe("rapport de panne (OV81)", () => {
  it("erreur ordinaire : version, système, tailles, outil, comptage, type et positions", () => {
    const log = createErrorLog(ORIGIN, () => 0);
    log.record(failed(TypeError, "x is undefined", STACK));
    const text = buildReport(log.list(), ctx(), 0);
    for (const part of ["Version : 0.1.6", "Windows, application de bureau, moteur Edg 131", "Fenêtre : 1280 × 720", "Écran : 1920 × 1080 (échelle 1.5)", "Outil actif : Stylo", "Pages du tableau affiché : 3", "traits 12, textes 2", "TypeError", "index-Ab1_x.js:12:345", "calcul:wasm-function[77]:0x1f2"])
      expect(text).toContain(part);
  });
  it("chemin, nom, adresse et courriel cités par le message ou la pile : rien ne reste", () => {
    const log = createErrorLog(ORIGIN);
    for (const secret of SECRETS) log.record(failed(Error, `échec : ${secret}\n    at ${ORIGIN}/${secret}.js:1:1`, STACK));
    const odd = failed(Error, "x", STACK);
    odd.name = "Marie Durand";
    log.record(odd);
    const webkit = new Error(SECRETS[0]);
    webkit.stack = `Marie@tauri://localhost/assets/index-Ab1_x.js:9:8\n@file:///Users/mdurand/Marie.js:1:1`;
    expect(framesOf(webkit, "tauri://localhost")).toEqual(["index-Ab1_x.js:9:8"]);
    log.record(webkit);
    const text = buildReport(log.list(), ctx({ language: "Marie Durand" }), 0);
    for (const word of ["Users", "mdurand", "Marie", "Durand", "Léa", "évaluation", "college", "jeton", "s3cr3t", "http", "tauri", "échec"]) expect(text).not.toContain(word);
  });
  it("raison qui n'est pas une erreur : ignorée", () => {
    const log = createErrorLog(ORIGIN);
    log.record(SECRETS[0]);
    log.record({ message: SECRETS[1] });
    expect(log.list()).toEqual([]);
  });
  it("dix erreurs au plus, les dernières", () => {
    let t = 0;
    const log = createErrorLog(ORIGIN, () => ++t);
    for (let i = 0; i < 25; i++) log.record(failed(Error, "x", `    at ${ORIGIN}/a.js:${i + 1}:1`));
    expect(log.list().map((e) => e.at)).toEqual([16, 17, 18, 19, 20, 21, 22, 23, 24, 25]);
  });
  it("les échos d'une panne sont regroupés et ne la chassent pas", () => {
    let t = 0;
    const log = createErrorLog(ORIGIN, () => ++t);
    log.record(new CoreLostError(new WebAssembly.RuntimeError("unreachable")));
    for (let i = 0; i < 40; i++) log.record(failed(Error, "emprunt", `    at ${ORIGIN}/a.js:1:1`));
    for (let i = 0; i < 40; i++) log.record(failed(Error, "autre", `    at ${ORIGIN}/b.js:${i + 1}:1`));
    expect(log.list()).toHaveLength(10);
    expect(log.list()[0]!.type).toBe("CoreLostError");
    const once = createErrorLog(ORIGIN);
    for (let i = 0; i < 3; i++) once.record(failed(Error, "x", `    at ${ORIGIN}/a.js:1:1`));
    expect(once.list()).toHaveLength(1);
    expect(buildReport(once.list(), ctx(), 0)).toContain("Error (× 3)");
  });
  it("message court : les positions restent entières ; module de calcul sous WebKit", () => {
    expect(framesOf(failed(Error, "1", `    at ${ORIGIN}/a.js:121:314`), ORIGIN)).toEqual(["a.js:121:314"]);
    const webkit = new Error("x");
    webkit.stack = "wasm-function[77]@[wasm code]";
    expect(framesOf(webkit, ORIGIN)).toEqual(["calcul:wasm-function[77]"]);
  });
  it("relevé qui lève : l'avis est dit quand même ; après la boîte grave, le rapport est proposé", async () => {
    const on = new Map<string, (e: { error?: unknown }) => void>();
    const notice = vi.fn();
    const afterGrave = vi.fn();
    installCrashNotice({ addEventListener: (k: string, cb: (e: object) => void) => void on.set(k, cb) } as CrashTarget, {
      grave: async () => undefined, notice, afterGrave, record: () => { throw new Error("relevé"); },
    });
    on.get("error")!({ error: new Error("a") });
    on.get("error")!({ error: new WebAssembly.RuntimeError("b") });
    expect(notice).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(afterGrave).toHaveBeenCalledTimes(1));
  });
  it("panique du cœur : comptage tenté, et dit impossible s'il lève", () => {
    const log = createErrorLog(ORIGIN);
    log.record(new WebAssembly.RuntimeError("unreachable"));
    expect(buildReport(log.list(), ctx(), 0)).toContain("RuntimeError");
    const text = buildReport(log.list(), ctx({ board: () => { throw new Error("recursive use of an object"); }, tool: () => { throw new Error("x"); } }), 0);
    expect(text).toContain("comptage impossible");
    expect(text).toContain("Outil actif : inconnu");
  });
  it("cœur perdu : le cœur n'est plus interrogé, la cause est notée", () => {
    const log = createErrorLog(ORIGIN);
    log.record(new CoreLostError(new WebAssembly.RuntimeError("unreachable")));
    const board = vi.fn(ctx().board);
    const text = buildReport(log.list(), ctx({ board }), 0);
    expect(board).not.toHaveBeenCalled();
    expect(text).toContain("CoreLostError");
    expect(text).toContain("cause : RuntimeError");
    expect(text).toContain("comptage impossible");
  });
  it("comptage : des nombres par type, jamais le contenu", () => {
    const doc = { pageIds: () => ["p1", "p2"], elementIdsOfKind: (p: string, k: string) => (k === "text" ? ["Marie Durand"] : k === "image" && p === "p1" ? ["a", "b"] : []) };
    expect(countBoard(doc)).toEqual({ pages: 2, kinds: [["textes", 2], ["images", 2]] });
  });
  it("le filet relève chaque erreur, même après son unique avis, et ignore le bruit du navigateur", () => {
    const on = new Map<string, (e: { error?: unknown }) => void>();
    const record = vi.fn();
    const notice = vi.fn();
    installCrashNotice({ addEventListener: (t: string, cb: (e: object) => void) => void on.set(t, cb) } as CrashTarget, { grave: async () => undefined, notice, record });
    for (const error of [new Error("a"), new Error("b"), new DOMException("c"), undefined]) on.get("error")!({ error });
    expect(record).toHaveBeenCalledTimes(2);
    expect(notice).toHaveBeenCalledTimes(1);
  });
  it("un avis ajouté après celui de l'erreur laisse le bouton du rapport", () => {
    const action = { label: "Enregistrer un rapport", run: () => undefined };
    showNotice("Erreur inattendue", action);
    showNotice("scan.pdf : avis");
    expect(currentToast()).toMatchObject({ text: "Erreur inattendue", lines: ["scan.pdf : avis"], action });
    clearToast();
  });
  it("nom du fichier : la date seule", () => {
    expect(reportName(new Date(2027, 0, 2, 10).getTime())).toBe("rapport-roomboard-2027-01-02.txt");
  });
});
