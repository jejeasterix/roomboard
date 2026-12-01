// Banc JETABLE OI82 : un tableau minimal (caméra, sélection, main au tableau ou au jeu, raccourci « t ») autour du VRAI
// pont du chapitre 9 (`createBlocBridge`) et de la VRAIE amorce (`bloc-hote.html`). Le code du modèle est lu à son
// adresse (fichier de l'app, connect-src 'self'), puis remis à l'amorce par le message `code` ; le fichier n'en garde rien.
// Messages ajoutés pour le socle (hors contrat du chapitre 9, filtrés sur la fenêtre du cadre comme bloc-bridge.ts:124) :
// `geste` (deux doigts → caméra), `rendre` (Échap → main au tableau), `main` (tableau → cadre, Entrée).
import { createBlocBridge, type BlocBridge, type FinResult } from "../../../apps/web/src/web/bloc-bridge";
import type { CodeBlock } from "../../../apps/web/src/web/web-file";
import { ecrireActivite, lireActivite, modeleConnu, valeurs, type Activite } from "./activite";

type El = { id: string; frame: HTMLIFrameElement | null; bridge: BlocBridge | null; act: Activite | null };
const stage = document.getElementById("stage") as HTMLElement;
const monde = document.getElementById("monde") as HTMLElement;
const cam = { x: 0, y: 0, s: 1 };
const els = new Map<string, El>();
const raccourcis: string[] = [];
const resultats: Record<string, FinResult> = {};
const messagesInconnus: string[] = [];
let selection: string | null = null;
let main: "tableau" | "jeu" = "tableau";
let rang = 0;

const appliquer = (): void => {
  monde.style.transform = `translate(${cam.x}px, ${cam.y}px) scale(${cam.s})`;
};
const borne = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const plain = (d: unknown): d is Record<string, unknown> => d !== null && typeof d === "object" && !Array.isArray(d) && Object.getPrototypeOf(d) === Object.prototype;
const signal = (d: unknown, t: string): boolean => plain(d) && d.rb === 1 && d.type === t && Object.keys(d).length === 2;
function geste(d: unknown): { dx: number; dy: number; echelle: number } | null {
  if (!plain(d) || d.rb !== 1 || d.type !== "geste" || Object.keys(d).length !== 5) return null;
  const { dx, dy, echelle } = d;
  if (typeof dx !== "number" || typeof dy !== "number" || typeof echelle !== "number") return null;
  if (![dx, dy, echelle].every(Number.isFinite)) return null;
  return { dx: borne(dx, -500, 500), dy: borne(dy, -500, 500), echelle: borne(echelle, 0.5, 2) };
}

window.addEventListener("message", (e) => {
  if (typeof e.data === "string") messagesInconnus.push(e.data);
  const el = [...els.values()].find((x) => x.frame !== null && e.source === x.frame.contentWindow);
  if (el === undefined || el.act === null) return; // seulement le cadre d'une activité connue
  const g = geste(e.data);
  if (g !== null) {
    cam.s = borne(cam.s * g.echelle, 0.25, 8);
    cam.x += g.dx;
    cam.y += g.dy;
    appliquer();
  } else if (signal(e.data, "rendre") && main === "jeu" && selection === el.id) rendreLaMain();
});
stage.addEventListener("keydown", (e) => {
  if (main !== "tableau") return;
  const el = selection === null ? undefined : els.get(selection);
  if (e.key === "Enter" && el?.frame && el.act) {
    e.preventDefault();
    main = "jeu";
    el.frame.focus();
    el.frame.contentWindow?.postMessage({ rb: 1, type: "main" }, "*");
    return;
  }
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) raccourcis.push(e.key); // tient lieu de keys.ts
});
function rendreLaMain(): void {
  main = "tableau";
  stage.focus();
}

function boite(id: string): HTMLElement {
  const box = document.createElement("div");
  box.className = "element";
  box.id = `el-${id}`;
  box.style.left = `${40 + (rang > 0 ? 800 : 0)}px`;
  box.style.top = `${20 + 560 * Math.max(0, rang - 1)}px`;
  rang += 1;
  const poignee = document.createElement("button");
  poignee.type = "button";
  poignee.className = "poignee";
  poignee.textContent = "Activité";
  poignee.addEventListener("click", () => {
    selection = id;
    for (const b of monde.querySelectorAll(".choisi")) b.classList.remove("choisi");
    box.classList.add("choisi");
    stage.focus();
  });
  box.append(poignee);
  monde.append(box);
  return box;
}
function carte(box: HTMLElement, texte: string): void {
  const c = document.createElement("p");
  c.className = "carte";
  c.textContent = texte; // texte seul, jamais inséré comme code de page
  box.append(c);
}
function monter(id: string, box: HTMLElement, block: CodeBlock, act: Activite | null, src?: string): void {
  const f = document.createElement("iframe");
  f.setAttribute("sandbox", "allow-scripts");
  f.title = act === null ? "Bloc" : "Activité";
  const el: El = { id, frame: f, bridge: null, act };
  els.set(id, el);
  if (src === undefined) {
    // Le pont écoute avant que le cadre entre dans la page (premier `load`, web-frames.ts:241-243).
    el.bridge = createBlocBridge(f, { block, active: true, win: window, onResult: (r) => void (resultats[id] = r), onStopped: () => undefined });
    f.src = blocHote();
  } else f.srcdoc = src;
  box.append(f);
}
/** Copie de `blocHostUrlFor` (web-frames.ts:71-75) : jeton `rbbloc` dans la coque, sinon à côté de la page. */
function blocHote(): string {
  const i = (globalThis as unknown as { __TAURI_INTERNALS__?: { convertFileSrc?: (p: string, proto: string) => string } }).__TAURI_INTERNALS__;
  return typeof i?.convertFileSrc === "function" ? i.convertFileSrc("bloc-hote.html", "rbbloc") : new URL("bloc-hote.html", location.href).href;
}
async function lire(url: URL): Promise<string> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url.pathname} : ${r.status}`);
  return r.text();
}

async function poser(id: string, texte: string): Promise<void> {
  const box = boite(id);
  const act = lireActivite(texte);
  const m = act === null ? null : modeleConnu(act);
  if (act === null || m === null) {
    els.set(id, { id, frame: null, bridge: null, act });
    return carte(box, act === null ? "Activité illisible" : `Activité : ${act.modele}`);
  }
  const base = new URL(m.dossier, location.href);
  const [js, css] = await Promise.all([lire(new URL(m.js, base)), lire(new URL(m.css, base))]);
  monter(id, box, { v: 1, type: "code", html: "", css, js, settings: act.reglages }, act);
}

Object.defineProperty(window, "__tableau", {
  value: Object.freeze({
    poser,
    etat: () => ({ cam: { ...cam }, selection, main, raccourcis: [...raccourcis], resultats: { ...resultats }, messagesInconnus: [...messagesInconnus] }),
    camera(x: number, y: number, s: number) {
      Object.assign(cam, { x, y, s });
      appliquer();
    },
    fichier: (id: string) => {
      const a = els.get(id)?.act;
      return a ? ecrireActivite(a) : null;
    },
    /** Bloc de code ordinaire (aucune activité) qui poste une fin, un geste et « rendre » : seul SON pont le croit. */
    poserIntrus() {
      const js = 'roomboard.finDePartie({score:99,total:99});parent.postMessage({rb:1,type:"geste",dx:300,dy:300,echelle:2},"*");parent.postMessage({rb:1,type:"rendre"},"*");';
      monter("intrus", boite("intrus"), { v: 1, type: "code", html: "", css: "", js, settings: [] }, null);
    },
    /** Patron écarté (P1) : le même code écrit dans un cadre srcdoc, qui hérite de la CSP de la page. */
    essaiSrcdoc(js: string, css: string) {
      const act = lireActivite(JSON.stringify({ v: 1, type: "activite", modele: "quiz", version: 1, reglages: [] }));
      const r = JSON.stringify(act === null ? {} : valeurs(act));
      const src = `<!doctype html><style>${css}</style><script>parent.postMessage("srcdoc-vu","*");window.roomboard={reglages:${r},surReglages(){},finDePartie(){}};</script><script>${js}</script>`;
      monter("srcdoc", boite("srcdoc"), { v: 1, type: "code", html: "", css: "", js: "", settings: [] }, null, src);
    },
  }),
});
appliquer();
