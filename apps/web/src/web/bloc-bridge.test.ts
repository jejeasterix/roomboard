import { describe, expect, it, vi } from "vitest";
import { createBlocBridge, isPret, readFin, type BlocBridgeOptions, type FinResult } from "./bloc-bridge";
import { settingValues, type CodeBlock, type SettingValue } from "./web-file";

const block: CodeBlock = {
  v: 1,
  type: "code",
  html: "<h1>Jeu</h1>",
  css: "h1{color:red}",
  js: "roomboard.finDePartie({ score: 1 })",
  settings: [
    { name: "mot", kind: "texte", value: "chat" },
    { name: "liste", kind: "liste", value: ["a", "b"] },
    { name: "cartes", kind: "lignes", columns: [{ name: "mot", kind: "texte" }], value: [{ mot: "x" }] },
  ],
  mark: "a".repeat(64),
};

/** Faux cadre : `contentWindow` espion, `load` déclenché à la main ; fenêtre de l'application = EventTarget. */
function rig(over: Partial<BlocBridgeOptions> = {}) {
  const win = new EventTarget();
  const sent: { msg: Record<string, unknown>; target: string }[] = [];
  const cw = { postMessage: vi.fn((msg: Record<string, unknown>, target: string) => void sent.push({ msg, target })) };
  const frame = Object.assign(new EventTarget(), { contentWindow: cw as unknown });
  let t = 0;
  const results: FinResult[] = [];
  const stopped: string[] = [];
  const bridge = createBlocBridge(frame as unknown as HTMLIFrameElement, {
    block,
    active: true,
    win: win as unknown as Window,
    onResult: (r) => void results.push(r),
    onStopped: (x) => void stopped.push(x),
    now: () => t,
    ...over,
  });
  const msg = (data: unknown, source: unknown = cw): void => void win.dispatchEvent(Object.assign(new Event("message"), { data, source }));
  const load = (): void => void frame.dispatchEvent(new Event("load"));
  return { win, cw, frame, sent, bridge, results, stopped, msg, load, tick: (ms: number) => void (t += ms) };
}
const PRET = { rb: 1, type: "pret" };

describe("bloc-bridge : poignée de main", () => {
  it("rien envoyé avant pret", () => {
    const r = rig();
    r.load();
    expect(r.sent).toEqual([]);
    expect(r.bridge.state).toBe("attente");
  });

  it("pret d'une autre source ignoré (cadre opaque voisin, source absente)", () => {
    const r = rig();
    const other = { postMessage: vi.fn() };
    r.msg(PRET, other);
    r.msg(PRET, null);
    r.load();
    expect(r.sent).toEqual([]);
    expect(other.postMessage).not.toHaveBeenCalled();
    expect(r.bridge.state).toBe("attente");
  });

  it("contentWindow absent : un pret à source nulle n'ouvre rien", () => {
    const r = rig();
    r.frame.contentWindow = null;
    r.msg(PRET, null);
    r.load();
    expect(r.bridge.state).toBe("attente");
    expect(r.cw.postMessage).not.toHaveBeenCalled();
  });

  it("pret avant le premier load : rien envoyé ; au load, un seul message code, cible *, vers ce contentWindow", () => {
    const r = rig();
    r.msg(PRET);
    expect(r.sent).toEqual([]);
    expect(r.bridge.state).toBe("attente");
    r.load();
    expect(r.cw.postMessage).toHaveBeenCalledTimes(1);
    expect(r.sent[0]!.target).toBe("*");
    expect(r.sent[0]!.msg.type).toBe("code");
    expect(r.bridge.state).toBe("envoye");
  });

  it("load puis pret : un seul envoi au pret", () => {
    const r = rig();
    r.load();
    expect(r.sent).toEqual([]);
    r.msg(PRET);
    expect(r.sent).toHaveLength(1);
    expect(r.sent[0]!.msg).toEqual({ rb: 1, type: "code", html: block.html, css: block.css, js: block.js, actif: true, settings: settingValues(block) });
  });

  it("second pret ignoré", () => {
    const r = rig();
    r.msg(PRET);
    r.load();
    r.msg(PRET);
    r.msg(PRET);
    expect(r.sent).toHaveLength(1);
  });

  it("inactif : js vide et actif false", () => {
    const r = rig({ active: false });
    r.msg(PRET);
    r.load();
    expect(r.sent[0]!.msg).toMatchObject({ rb: 1, type: "code", html: block.html, css: block.css, js: "", actif: false });
  });

  it("message code : objet simple aux clés fermées, cloné à la main, sans marque ni fonction", () => {
    const r = rig();
    r.msg(PRET);
    r.load();
    const m = r.sent[0]!.msg;
    expect(Object.getPrototypeOf(m)).toBe(Object.prototype);
    expect(Object.keys(m).sort()).toEqual(["actif", "css", "html", "js", "rb", "settings", "type"]);
    expect(JSON.parse(JSON.stringify(m))).toEqual(m);
    const s = m.settings as Record<string, unknown>;
    expect(Object.getPrototypeOf(s)).toBe(Object.prototype);
    // Copie faite ici : le contenu du document n'est jamais remis par référence.
    expect(s.liste).not.toBe(block.settings[1]!.value);
    expect((s.cartes as unknown[])[0]).not.toBe((block.settings[2]!.value as unknown[])[0]);
  });

  it("réglage nommé __proto__ : clé propre, prototype du message intact", () => {
    const b: CodeBlock = { ...block, settings: [{ name: "__proto__", kind: "texte", value: "piège" }] };
    const r = rig({ block: b });
    r.msg(PRET);
    r.load();
    const s = r.sent[0]!.msg.settings as Record<string, unknown>;
    expect(Object.getPrototypeOf(s)).toBe(Object.prototype);
    expect(Object.prototype.hasOwnProperty.call(s, "__proto__")).toBe(true);
    expect(Object.getOwnPropertyDescriptor(s, "__proto__")!.value).toBe("piège");
  });

  it("second load → arrete, onStopped, plus aucun envoi (sendSettings muet, pret muet)", () => {
    const r = rig();
    r.msg(PRET);
    r.load();
    r.load();
    expect(r.bridge.state).toBe("arrete");
    expect(r.stopped).toEqual(["navigation"]);
    r.bridge.sendSettings({ mot: "chien" });
    r.msg(PRET);
    r.load();
    expect(r.sent).toHaveLength(1);
    expect(r.stopped).toEqual(["navigation"]);
  });

  it("second load avant pret → arrete, jamais de code", () => {
    const r = rig();
    r.load();
    r.load();
    r.msg(PRET);
    expect(r.sent).toEqual([]);
    expect(r.bridge.state).toBe("arrete");
    expect(r.stopped).toEqual(["navigation"]);
  });

  it("sendSettings : seulement en envoye, objet reglages cloné, valeur hors schéma retirée", () => {
    const r = rig();
    r.bridge.sendSettings({ mot: "chien" });
    expect(r.sent).toEqual([]);
    r.msg(PRET);
    r.load();
    const rows = [{ mot: "y" }];
    const values = { mot: "chien", n: 4, liste: ["c"], cartes: rows, f: (() => 1) as unknown as SettingValue, inf: Infinity, o: { a: 1 } as unknown as SettingValue };
    r.bridge.sendSettings(values);
    expect(r.sent).toHaveLength(2);
    const m = r.sent[1]!.msg;
    expect(r.sent[1]!.target).toBe("*");
    expect(m).toEqual({ rb: 1, type: "reglages", settings: { mot: "chien", n: 4, liste: ["c"], cartes: [{ mot: "y" }] } });
    expect((m.settings as Record<string, unknown>).cartes).not.toBe(rows);
  });
});

describe("bloc-bridge : fin de partie", () => {
  it("readFin accepte {rb:1,type:\"fin\",score:3,total:5}", () => {
    expect(readFin({ rb: 1, type: "fin", score: 3, total: 5 })).toEqual({ score: 3, total: 5 });
    expect(readFin({ rb: 1, type: "fin", score: -2.5, elements: 0 })).toEqual({ score: -2.5, elements: 0 });
  });
  it("readFin refuse 1e309", () => {
    expect(readFin({ rb: 1, type: "fin", score: 1e309 })).toBeNull();
    expect(readFin({ rb: 1, type: "fin", score: Number.NaN })).toBeNull();
    expect(readFin({ rb: 1, type: "fin", total: 1e309 })).toBeNull();
  });
  it("readFin refuse score 1e6+1", () => {
    expect(readFin({ rb: 1, type: "fin", score: 1e6 + 1 })).toBeNull();
    expect(readFin({ rb: 1, type: "fin", score: -1e6 - 1 })).toBeNull();
    expect(readFin({ rb: 1, type: "fin", score: 1e6 })).toEqual({ score: 1e6 });
  });
  it("readFin refuse total 2.5 et total négatif", () => {
    expect(readFin({ rb: 1, type: "fin", total: 2.5 })).toBeNull();
    expect(readFin({ rb: 1, type: "fin", elements: -1 })).toBeNull();
    expect(readFin({ rb: 1, type: "fin", total: "5" })).toBeNull();
  });
  it("readFin refuse une clé en plus", () => {
    expect(readFin({ rb: 1, type: "fin", score: 3, commande: "effacer" })).toBeNull();
  });
  it("readFin refuse un tableau, un objet à prototype null, un autre type", () => {
    expect(readFin([1, "fin"])).toBeNull();
    expect(readFin(Object.assign(Object.create(null), { rb: 1, type: "fin", score: 3 }))).toBeNull();
    expect(readFin({ rb: 1, type: "run", score: 3 })).toBeNull();
    expect(readFin({ rb: 2, type: "fin" })).toBeNull();
    expect(readFin(null)).toBeNull();
    expect(readFin("fin")).toBeNull();
  });
  it("isPret : deux clés exactement", () => {
    expect(isPret({ rb: 1, type: "pret" })).toBe(true);
    expect(isPret({ rb: 1, type: "pret", x: 1 })).toBe(false);
    expect(isPret({ type: "pret" })).toBe(false);
    expect(isPret([1, "pret"])).toBe(false);
    expect(isPret(null)).toBe(false);
  });

  it("1 000 fin en une seconde → un seul onResult ; la seconde suivante, un de plus", () => {
    const r = rig();
    r.msg(PRET);
    r.load();
    for (let i = 0; i < 1000; i++) {
      r.msg({ rb: 1, type: "fin", score: i, total: 1000 });
      r.tick(0.9);
    }
    expect(r.results).toEqual([{ score: 0, total: 1000 }]);
    r.tick(101); // 1 000 pas de 0,9 donnent 899,99… (arrondi flottant) : on passe franchement la seconde
    r.msg({ rb: 1, type: "fin", score: 7, total: 10 });
    expect(r.results).toEqual([{ score: 0, total: 1000 }, { score: 7, total: 10 }]);
  });

  it("fin d'une autre source ignorée", () => {
    const r = rig();
    r.msg(PRET);
    r.load();
    r.msg({ rb: 1, type: "fin", score: 3 }, { postMessage: vi.fn() });
    r.msg({ rb: 1, type: "fin", score: 3 }, null);
    expect(r.results).toEqual([]);
  });

  it("fin avant l'envoi du code, ou après l'arrêt : ignorée", () => {
    const r = rig();
    r.msg({ rb: 1, type: "fin", score: 1 });
    r.msg(PRET);
    r.load();
    r.load();
    r.tick(5000);
    r.msg({ rb: 1, type: "fin", score: 2 });
    expect(r.results).toEqual([]);
  });

  it("{type:\"run\"} ignoré : ni envoi, ni résultat, ni arrêt", () => {
    const r = rig();
    r.msg(PRET);
    r.load();
    r.msg({ type: "run", code: "x" });
    r.msg({ rb: 1, type: "run" });
    r.msg({ rb: 1, type: "code", html: "<b>x</b>" });
    r.msg("pret");
    expect(r.sent).toHaveLength(1);
    expect(r.results).toEqual([]);
    expect(r.stopped).toEqual([]);
    expect(r.bridge.state).toBe("envoye");
  });

  it("dispose retire l'écouteur", () => {
    const r = rig();
    const spy = vi.spyOn(r.win, "removeEventListener");
    r.bridge.dispose();
    expect(spy).toHaveBeenCalledWith("message", expect.any(Function));
    r.msg(PRET);
    r.load();
    r.load();
    expect(r.sent).toEqual([]);
    expect(r.stopped).toEqual([]);
  });
});

describe("bloc-bridge : départ annoncé (pagehide) et pause", () => {
  const DEPART = { rb: 1, type: "depart" };
  it("depart du cadre → arrete et onStopped navigation sans attendre un second load ; plus aucun envoi", () => {
    const r = rig();
    r.msg(PRET);
    r.load();
    r.msg(DEPART);
    expect(r.bridge.state).toBe("arrete");
    expect(r.stopped).toEqual(["navigation"]);
    r.bridge.sendSettings({ mot: "chien" });
    r.load();
    r.msg(DEPART);
    expect(r.sent).toHaveLength(1);
    expect(r.stopped).toEqual(["navigation"]);
  });

  it("depart d'un bloc en pause, ou avant l'envoi du code : arrêt aussi", () => {
    const p = rig({ active: false });
    p.msg(PRET);
    p.load();
    p.msg(DEPART);
    expect(p.stopped).toEqual(["navigation"]);
    const q = rig();
    q.msg(DEPART);
    q.msg(PRET);
    q.load();
    expect(q.sent).toEqual([]);
    expect(q.stopped).toEqual(["navigation"]);
  });

  it("depart d'une autre source, sans source ou à clé en plus : ignoré", () => {
    const r = rig();
    r.msg(PRET);
    r.load();
    r.msg(DEPART, { postMessage: vi.fn() });
    r.msg(DEPART, null);
    r.msg({ rb: 1, type: "depart", x: 1 });
    r.msg({ type: "depart" });
    expect(r.stopped).toEqual([]);
    expect(r.bridge.state).toBe("envoye");
  });

  it("bloc en pause (active false) : fin de partie ignorée", () => {
    const r = rig({ active: false });
    r.msg(PRET);
    r.load();
    r.msg({ rb: 1, type: "fin", score: 3, total: 5 });
    expect(r.results).toEqual([]);
    expect(r.bridge.state).toBe("envoye");
  });
});
