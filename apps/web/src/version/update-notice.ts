/**
 * OV81 : l'avis « nouvelle version », posé dans un coin, sans boîte. Il ne se montre qu'avant le premier geste sur
 * RoomBoard et s'efface à ce geste : écrire, présenter, annoter ou filmer commencent tous par un appui ou une touche,
 * l'avis n'est donc jamais sur la page pendant la classe. Il reviendra au contrôle du lendemain.
 */
import type { Update } from "./update-check";
import "./update-notice.css";

export const updateText = (version: string): string => `La version ${version} de RoomBoard est disponible.`;
export const UPDATE_SEE = "Voir la nouvelle version";
export const UPDATE_LATER = "Plus tard";

export interface NoticeDeps {
  find(): Promise<Update | null>;
  open(url: string): void;
  /** « Plus tard » : cette version-là se tait. */
  later(version: string): void;
}

const GESTURES = ["pointerdown", "keydown"] as const;
/** Laissé sans réponse, l'avis s'efface : il ne reste pas projeté pendant que la classe écoute. */
export const UPDATE_SHOWN_MS = 20_000;

export async function announceUpdate(win: Window, d: NoticeDeps): Promise<void> {
  const doc = win.document;
  let box: HTMLElement | null = null;
  let touched = false;
  let timer: number | undefined;
  const close = (): void => {
    win.clearTimeout(timer);
    for (const type of GESTURES) win.removeEventListener(type, gesture, true);
    box?.remove();
    box = null;
  };
  const gesture = (e: Event): void => {
    if (box !== null && e.target instanceof Node && box.contains(e.target)) return;
    // Tab et Maj mènent à ses boutons au clavier.
    const key = (e as KeyboardEvent).key;
    if (key === "Tab" || key === "Shift") return;
    touched = true;
    close();
  };
  for (const type of GESTURES) win.addEventListener(type, gesture, true);
  const found = await d.find();
  // Annotation, présentation ou boîte déjà ouverte : rien par-dessus.
  if (found === null || touched || doc.querySelector('.rb-layout:not([data-mode="board"]), [aria-modal="true"]') !== null) return close();
  box = doc.createElement("div");
  box.className = "rb-update";
  box.setAttribute("role", "status");
  const text = doc.createElement("span");
  text.textContent = updateText(found.version);
  const button = (label: string, name: string, run: () => void): HTMLButtonElement => {
    const b = doc.createElement("button");
    b.type = "button";
    b.className = "rb-toast-action";
    b.dataset["update"] = name;
    b.textContent = label;
    b.addEventListener("click", () => {
      run();
      close();
    });
    return b;
  };
  box.append(
    text,
    button(UPDATE_SEE, "voir", () => d.open(found.url)),
    button(UPDATE_LATER, "plus-tard", () => d.later(found.version)),
  );
  doc.body.append(box);
  timer = win.setTimeout(close, UPDATE_SHOWN_MS);
}
