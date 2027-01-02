/**
 * OV81 : le rapport montré en entier avant d'être enregistré. DOM simple, sans l'interface principale : il doit s'ouvrir
 * même quand celle-ci est en panne. Rien n'est envoyé.
 */
import "./report-dialog.css";

export const REPORT_ACTION = "Enregistrer un rapport";
export const REPORT_OFFER = "Un rapport de panne peut être enregistré, maintenant ou plus tard dans les Réglages.";
export const REPORT_TITLE = "Rapport de panne";
export const REPORT_SAVE = "Enregistrer le fichier";
export const REPORT_HINT =
  "Voici tout ce que contient le fichier : ni vos textes, ni vos noms, ni vos fichiers. Rien n'est envoyé : vous l'enregistrez, puis vous le transmettez vous-même à l'équipe de RoomBoard.";
export const REPORT_SAVED = "Rapport enregistré.";
export const REPORT_FAILED = "Le rapport n'a pas pu être enregistré. Vous pouvez en copier le texte.";

export function openReportDialog(doc: Document, text: string, save: () => Promise<boolean>): void {
  if (doc.querySelector(".rb-report") !== null) return;
  const dialog = doc.createElement("dialog");
  dialog.className = "rb-report";
  dialog.setAttribute("aria-modal", "true");
  dialog.setAttribute("aria-label", REPORT_TITLE);
  const add = <K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, content = ""): HTMLElementTagNameMap[K] => {
    const el = doc.createElement(tag);
    el.textContent = content;
    parent.append(el);
    return el;
  };
  add(dialog, "h2", REPORT_TITLE);
  add(dialog, "p", REPORT_HINT);
  const content = add(dialog, "textarea", text);
  content.readOnly = true;
  content.rows = 18;
  const status = add(dialog, "p");
  status.setAttribute("role", "status");
  const actions = add(dialog, "div");
  const button = (label: string, name: string): HTMLButtonElement => {
    const b = add(actions, "button", label);
    b.type = "button";
    b.className = "rb-toast-action";
    b.dataset["report"] = name;
    return b;
  };
  button("Fermer", "fermer").addEventListener("click", () => dialog.close());
  button(REPORT_SAVE, "enregistrer").addEventListener("click", () => {
    status.textContent = "";
    // Boîte d'enregistrement annulée : rien à dire, le rapport reste montré.
    void save().then(
      (saved) => void (status.textContent = saved ? REPORT_SAVED : ""),
      () => void (status.textContent = REPORT_FAILED),
    );
  });
  // Les touches du tableau ne passent pas derrière ; Ctrl et Méta remontent (Ctrl+S garde le tableau).
  dialog.addEventListener("keydown", (e) => {
    if (!e.ctrlKey && !e.metaKey) e.stopPropagation();
  });
  dialog.addEventListener("close", () => dialog.remove());
  doc.body.append(dialog);
  dialog.showModal();
}
