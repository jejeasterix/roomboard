import { describe, expect, it, vi } from "vitest";
import {
  ECHELLE_MAX,
  ECHELLE_MIN,
  GESTE_MAX,
  createBlocBridge,
  isPret,
  readFin,
  readSignal,
  type BlocBridgeOptions,
  type BlocSignal,
  type FinResult,
} from "./bloc-bridge";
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
  it("readFin refuse un score au-dessus du total (« 13 sur 12 »)", () => {
    expect(readFin({ rb: 1, type: "fin", score: 13, total: 12 })).toBeNull();
    expect(readFin({ rb: 1, type: "fin", score: 12.5, total: 12 })).toBeNull();
    expect(readFin({ rb: 1, type: "fin", score: 12, total: 12 })).toEqual({ score: 12, total: 12 });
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

// OI82, T4 (DA-4) : signaux d'activité jeu → tableau (`rendre`, `plein-ecran`, `geste`), `main` et `plein-ecran`
// tableau → jeu. Patron écarté : le banc de l'essai (un écouteur pour tous les cadres, émetteur cherché parmi eux,
// geste ramené dans ses bornes, aucun contrôle d'état). Ici : un pont par cadre, fenêtre de CE cadre seulement, état
// `envoye` et bloc actif exigés, toute forme hors contrat refusée (jamais bornée en silence).
describe("bloc-bridge : signaux d'activité (OI82, DA-4)", () => {
  const GESTE = { rb: 1, type: "geste", dx: 12, dy: -3, echelle: 1.25 };
  const RENDRE = { rb: 1, type: "rendre" };
  const PLEIN = { rb: 1, type: "plein-ecran", oui: true };
  /** Pont d'une activité connue (le seul qui reçoit `onSignal`), code envoyé. */
  function ouvert(over: Partial<BlocBridgeOptions> = {}) {
    const signals: BlocSignal[] = [];
    const r = rig({ onSignal: (s) => void signals.push(s), ...over });
    r.msg(PRET);
    r.load();
    return { ...r, signals };
  }

  it("signal d'une autre fenêtre : ignoré", () => {
    const a = ouvert();
    // Second cadre d'activité connue, sur la MÊME fenêtre d'application (cas que le banc de l'essai attribuait par recherche).
    const cwB = { postMessage: vi.fn() };
    const frameB = Object.assign(new EventTarget(), { contentWindow: cwB as unknown });
    const deB: BlocSignal[] = [];
    createBlocBridge(frameB as unknown as HTMLIFrameElement, {
      block,
      active: true,
      win: a.win as unknown as Window,
      onResult: () => undefined,
      onStopped: () => undefined,
      onSignal: (s) => void deB.push(s),
    });
    a.msg(PRET, cwB);
    frameB.dispatchEvent(new Event("load"));
    a.msg(GESTE, cwB);
    a.msg(RENDRE, cwB);
    a.msg(PLEIN, cwB);
    a.msg(GESTE, { postMessage: vi.fn() });
    a.msg(RENDRE, null);
    expect(a.signals).toEqual([]);
    expect(deB.map((s) => s.type)).toEqual(["geste", "rendre", "plein-ecran"]);
    // Témoin : le même message, venu de la fenêtre de CE cadre, est cru par CE pont seulement.
    a.msg(GESTE);
    expect(a.signals).toEqual([{ type: "geste", dx: 12, dy: -3, echelle: 1.25 }]);
    expect(deB).toHaveLength(3);
  });

  it("geste hors bornes : null", () => {
    expect(GESTE_MAX).toBe(500);
    expect(ECHELLE_MIN).toBe(0.5);
    expect(ECHELLE_MAX).toBe(2);
    expect(readSignal({ ...GESTE, dx: 500.5 })).toBeNull();
    expect(readSignal({ ...GESTE, dx: -501 })).toBeNull();
    expect(readSignal({ ...GESTE, dy: 1e5 })).toBeNull();
    expect(readSignal({ ...GESTE, dy: -1e309 })).toBeNull();
    expect(readSignal({ ...GESTE, echelle: 0.49 })).toBeNull();
    expect(readSignal({ ...GESTE, echelle: 2.01 })).toBeNull();
    expect(readSignal({ ...GESTE, echelle: 0 })).toBeNull();
    expect(readSignal({ ...GESTE, echelle: -1 })).toBeNull();
    // Bornes incluses.
    expect(readSignal({ ...GESTE, dx: -500, dy: 500, echelle: 0.5 })).toEqual({ type: "geste", dx: -500, dy: 500, echelle: 0.5 });
    expect(readSignal({ ...GESTE, dx: 0, dy: 0, echelle: 2 })).toEqual({ type: "geste", dx: 0, dy: 0, echelle: 2 });
    // Le pont ne ramène rien dans les bornes : un geste hors bornes n'atteint jamais onSignal.
    const r = ouvert();
    r.msg({ ...GESTE, dx: 9999 });
    r.msg({ ...GESTE, echelle: 40 });
    expect(r.signals).toEqual([]);
  });

  it("clé en trop : null", () => {
    expect(readSignal({ ...RENDRE, x: 1 })).toBeNull();
    expect(readSignal({ ...PLEIN, commande: "effacer" })).toBeNull();
    expect(readSignal({ ...GESTE, commande: "effacer" })).toBeNull();
    // Clé manquante ou renommée, valeur d'un autre genre.
    expect(readSignal({ rb: 1, type: "plein-ecran" })).toBeNull();
    expect(readSignal({ rb: 1, type: "plein-ecran", non: true })).toBeNull();
    expect(readSignal({ rb: 1, type: "plein-ecran", oui: 1 })).toBeNull();
    expect(readSignal({ rb: 1, type: "plein-ecran", oui: "true" })).toBeNull();
    expect(readSignal({ rb: 1, type: "geste", dx: 1, dy: 1, scale: 1 })).toBeNull();
    expect(readSignal({ rb: 1, type: "geste", dx: 1, dy: 1 })).toBeNull();
    // Type hors des trois signaux (dont les messages d'OI69 et le `main` sortant).
    expect(readSignal({ rb: 1, type: "main" })).toBeNull();
    expect(readSignal({ rb: 1, type: "pret" })).toBeNull();
    expect(readSignal({ rb: 1, type: "fin", score: 1 })).toBeNull();
    const r = ouvert();
    r.msg({ ...RENDRE, x: 1 });
    r.msg({ ...GESTE, commande: "effacer" });
    expect(r.signals).toEqual([]);
  });

  it("échelle NaN : null", () => {
    expect(readSignal({ ...GESTE, echelle: Number.NaN })).toBeNull();
    expect(readSignal({ ...GESTE, dx: Number.NaN })).toBeNull();
    expect(readSignal({ ...GESTE, dy: Number.NEGATIVE_INFINITY })).toBeNull();
    expect(readSignal({ ...GESTE, echelle: "1" })).toBeNull();
    expect(readSignal({ ...GESTE, dx: null })).toBeNull();
  });

  it("rb absent : null", () => {
    expect(readSignal({ type: "rendre" })).toBeNull();
    expect(readSignal({ type: "geste", dx: 1, dy: 1, echelle: 1, x: 0 })).toBeNull();
    expect(readSignal({ ...RENDRE, rb: 2 })).toBeNull();
    expect(readSignal({ ...RENDRE, rb: "1" })).toBeNull();
    // Forme autre qu'un objet simple.
    expect(readSignal(Object.assign(Object.create(null), RENDRE))).toBeNull();
    expect(readSignal([1, "rendre"])).toBeNull();
    expect(readSignal("rendre")).toBeNull();
    expect(readSignal(null)).toBeNull();
    expect(readSignal(undefined)).toBeNull();
  });

  it("sans onSignal : signaux ignorés", () => {
    // Bloc ordinaire (copie « Voir et modifier le code » comprise) : son pont n'a pas d'onSignal, rien n'est cru.
    const r = rig();
    r.msg(PRET);
    r.load();
    r.msg(GESTE);
    r.msg(RENDRE);
    r.msg(PLEIN);
    expect(r.sent).toHaveLength(1);
    expect(r.results).toEqual([]);
    expect(r.stopped).toEqual([]);
    expect(r.bridge.state).toBe("envoye");
  });

  it("avant envoi : signal ignoré", () => {
    const signals: BlocSignal[] = [];
    const r = rig({ onSignal: (s) => void signals.push(s) });
    r.msg(GESTE);
    r.load(); // load sans pret : toujours en attente
    r.msg(RENDRE);
    expect(r.bridge.state).toBe("attente");
    expect(signals).toEqual([]);
    r.msg(PRET);
    expect(r.bridge.state).toBe("envoye");
    r.msg(RENDRE); // témoin : en envoye, le même signal passe
    expect(signals).toEqual([{ type: "rendre" }]);
    r.load(); // navigation : arrêt
    r.msg(RENDRE);
    expect(signals).toHaveLength(1);
    // Bloc en pause (inactif) : aucun script à croire, même code envoyé.
    const p = ouvert({ active: false });
    p.msg(RENDRE);
    p.msg(GESTE);
    expect(p.signals).toEqual([]);
  });

  it("giveHand avant envoi : aucun message", () => {
    const r = rig();
    r.bridge.giveHand();
    r.bridge.setFull(true);
    r.load();
    r.bridge.giveHand();
    expect(r.sent).toEqual([]);
    // Après l'arrêt non plus.
    const s = rig();
    s.msg(PRET);
    s.load();
    s.load();
    s.bridge.giveHand();
    s.bridge.setFull(false);
    expect(s.sent).toHaveLength(1);
  });

  it("giveHand après envoi : main", () => {
    const r = rig();
    r.msg(PRET);
    r.load();
    r.bridge.giveHand();
    expect(r.sent).toHaveLength(2);
    expect(r.sent[1]).toEqual({ msg: { rb: 1, type: "main" }, target: "*" });
    expect(Object.getPrototypeOf(r.sent[1]!.msg)).toBe(Object.prototype);
    r.bridge.giveHand();
    expect(r.sent[2]!.msg).not.toBe(r.sent[1]!.msg);
  });

  it("setFull(true) : plein-ecran oui", () => {
    const r = rig();
    r.msg(PRET);
    r.load();
    r.bridge.setFull(true);
    r.bridge.setFull(false);
    r.bridge.setFull("oui" as unknown as boolean); // jamais remis tel quel : seul `true` vaut oui
    expect(r.sent.slice(1)).toEqual([
      { msg: { rb: 1, type: "plein-ecran", oui: true }, target: "*" },
      { msg: { rb: 1, type: "plein-ecran", oui: false }, target: "*" },
      { msg: { rb: 1, type: "plein-ecran", oui: false }, target: "*" },
    ]);
  });

  it("readSignal rend un objet neuf", () => {
    const g = { ...GESTE };
    const s = readSignal(g);
    expect(s).not.toBe(g);
    expect(s).toEqual({ type: "geste", dx: 12, dy: -3, echelle: 1.25 }); // sans `rb` : ce n'est pas le message reçu
    expect(Object.getPrototypeOf(s)).toBe(Object.prototype);
    expect(readSignal({ ...RENDRE })).toEqual({ type: "rendre" });
    expect(readSignal({ rb: 1, type: "plein-ecran", oui: false })).toEqual({ type: "plein-ecran", oui: false });
    expect(readSignal(g)).not.toBe(s);
    // Le pont remet à onSignal ce même objet neuf, jamais le message reçu.
    const r = ouvert();
    const m = { ...PLEIN };
    r.msg(m);
    expect(r.signals).toEqual([{ type: "plein-ecran", oui: true }]);
    expect(r.signals[0]).not.toBe(m);
  });
});

describe("bloc-bridge : programme qui tourne trop longtemps (OJ41)", () => {
  it("{rb:1,type:\"trop-long\"} venu du cadre : arrete, onStopped(\"trop-long\"), plus aucun envoi", () => {
    const r = rig();
    r.msg(PRET);
    r.load();
    r.msg({ rb: 1, type: "trop-long" });
    expect(r.bridge.state).toBe("arrete");
    expect(r.stopped).toEqual(["trop-long"]);
    r.bridge.sendSettings({ mot: "chien" });
    expect(r.sent).toHaveLength(1);
  });
  it("d'une autre source, ou avec une clé de plus : ignoré", () => {
    const r = rig();
    r.msg(PRET);
    r.load();
    r.msg({ rb: 1, type: "trop-long" }, { postMessage() {} });
    r.msg({ rb: 1, type: "trop-long", x: 1 });
    expect(r.bridge.state).toBe("envoye");
    expect(r.stopped).toEqual([]);
  });
});
