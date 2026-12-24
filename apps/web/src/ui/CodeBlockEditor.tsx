/** Éditeur du bloc de code (OI69, T8 ; décisions 25, 29, 30) : trois zones, réglages, aperçu en direct. Un bloc en pause
 *  s'aperçoit sans programme tant que l'activation n'a pas été confirmée (mêmes deux temps et mêmes mots que le tableau,
 *  `TRUST_STEPS` de `web-frames.ts`) ; « Enregistrer » ne réécrit la marque que si le bloc était sûr ou activé ici. Un
 *  aperçu qui change de page est arrêté comme sur le tableau (décision 27) : cadre retiré, « Relancer l'aperçu ». */
import { inertBehind } from "./modal-inert";
import { Show, createMemo, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import { TRUST_STEPS } from "../app/web-frames";
import { createBlocBridge, type BlocBridge } from "../web/bloc-bridge";
import { CODE_MAX, normalize, SETTINGS_MAX, type CodeBlock } from "../web/web-file";
import { Icon } from "./IconButton";
import "./web.css";

export interface CodeBlockEditorProps {
  readonly initial: CodeBlock | null; // null : nouveau bloc
  readonly trusted: boolean; // marque vérifiée
  readonly blocHostUrl: string;
  onPlace(b: CodeBlock): void | Promise<boolean>;
  onSave(b: CodeBlock, trust: "marquer" | "garder"): void | Promise<boolean>;
  onCancel(): void;
}

export const CODE_PREVIEW_DELAY_MS = 400;
const MSG_SIZE = "Le code est trop long : 256 Kio au plus pour la structure, l'apparence et le comportement ensemble.";
const MSG_SETTINGS_SIZE = "Les réglages sont trop volumineux : 1 Mio au plus.";
const bytes = (s: string): number => new TextEncoder().encode(s).length;
const isRec = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const KINDS = ["texte", "nombre", "image", "liste", "lignes"];
const MSG_STOPPED = "Ce bloc a voulu changer de page : il est arrêté.";

type Built = { ok: true; block: CodeBlock } | { ok: false; message: string };

function settingProblem(raw: unknown, n: number): string | null {
  const head = `Réglage ${n} : `;
  if (!isRec(raw)) return head + "chaque réglage a un nom, un type et une valeur entre accolades.";
  if (typeof raw["name"] !== "string" || !/^[\p{L}\p{N}_]{1,40}$/u.test(raw["name"])) return head + "le nom doit faire 1 à 40 lettres ou chiffres.";
  if (typeof raw["kind"] !== "string" || !KINDS.includes(raw["kind"])) return head + "le type doit être texte, nombre, image, liste ou lignes.";
  try {
    normalize({ v: 1, type: "code", html: "", css: "", js: "", settings: [raw] });
    return null;
  } catch {
    return head + `la valeur ne convient pas au type « ${raw["kind"]} » ou dépasse les limites.`;
  }
}

/** Texte des zones → bloc vérifié (mêmes bornes que l'enregistrement), ou le message à montrer. La marque d'origine est gardée. */
export function buildBlock(html: string, css: string, js: string, settingsText: string, mark: string | undefined): Built {
  if (bytes(html + css + js) > CODE_MAX) return { ok: false, message: MSG_SIZE };
  let raw: unknown;
  try {
    raw = settingsText.trim() === "" ? [] : JSON.parse(settingsText);
  } catch {
    return { ok: false, message: "Réglages : le texte n'est pas une liste valide. Vérifiez les crochets, les accolades et les guillemets." };
  }
  if (!Array.isArray(raw)) return { ok: false, message: "Réglages : il faut une liste entre crochets, un réglage par élément." };
  if (raw.length > 32) return { ok: false, message: "Réglages : 32 au plus." };
  for (let i = 0; i < raw.length; i++) {
    const p = settingProblem(raw[i], i + 1);
    if (p !== null) return { ok: false, message: p };
  }
  const names = raw.map((r) => (r as Record<string, unknown>)["name"]);
  if (new Set(names).size !== names.length) return { ok: false, message: "Réglages : deux réglages portent le même nom." };
  if (bytes(JSON.stringify(raw)) > SETTINGS_MAX) return { ok: false, message: MSG_SETTINGS_SIZE };
  try {
    return { ok: true, block: normalize({ v: 1, type: "code", html, css, js, settings: raw, ...(mark === undefined ? {} : { mark }) }) as CodeBlock };
  } catch {
    return { ok: false, message: "Ce bloc dépasse les limites d'enregistrement." };
  }
}

export function CodeBlockEditor(props: CodeBlockEditorProps): JSX.Element {
  const ini = props.initial;
  const [html, setHtml] = createSignal(ini?.html ?? "");
  const [css, setCss] = createSignal(ini?.css ?? "");
  const [js, setJs] = createSignal(ini?.js ?? "");
  const [settings, setSettings] = createSignal(ini === null || ini.settings.length === 0 ? "" : JSON.stringify(ini.settings, null, 2));
  const [activated, setActivated] = createSignal(false);
  const [confirming, setConfirming] = createSignal(false);
  const [asking, setAsking] = createSignal(false); // premier temps du geste de confiance : avertissement montré
  const [stopped, setStopped] = createSignal(false); // l'aperçu a changé de page : arrêté jusqu'à « Relancer l'aperçu »
  const [refusal, setRefusal] = createSignal<string | null>(null);
  const first = { html: html(), css: css(), js: js(), settings: settings() };
  const changed = createMemo(() => html() !== first.html || css() !== first.css || js() !== first.js || settings() !== first.settings);
  const paused = (): boolean => ini !== null && !props.trusted && !activated();
  const built = createMemo(() => buildBlock(html(), css(), js(), settings(), ini?.mark));
  const message = (): string | null => refusal() ?? (built().ok ? null : (built() as { message: string }).message);

  let host: HTMLDivElement | undefined;
  let area: HTMLTextAreaElement | undefined;
  let bridge: BlocBridge | null = null;
  let frame: HTMLIFrameElement | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let root: HTMLDivElement | undefined;
  let writing = false;

  const stopPreview = (): void => {
    bridge?.dispose();
    frame?.remove();
    bridge = null;
    frame = null;
  };
  /** Recrée l'aperçu : même page hôte que sur le tableau, jamais `srcdoc` ; seul `allow-scripts`. */
  const preview = (): void => {
    const b = built();
    if (!b.ok || host === undefined) return;
    stopPreview();
    const f = document.createElement("iframe");
    // vocabulaire : identifiant technique ou directive de sécurité, jamais montré
    f.setAttribute("sandbox", "allow-scripts");
    f.setAttribute("title", "Aperçu du bloc");
    f.setAttribute("src", props.blocHostUrl);
    f.className = "rb-code-frame";
    setStopped(false);
    bridge = createBlocBridge(f, { block: b.block, active: !paused(), win: window, onResult: () => undefined, onStopped: () => parkPreview(f) });
    frame = f;
    host.append(f);
  };
  /** Même arrêt que `park` du tableau : pont muet, cadre vidé puis retiré ; seul « Relancer l'aperçu » le remonte. */
  const parkPreview = (f: HTMLIFrameElement): void => {
    if (frame !== f) return;
    if (timer !== null) clearTimeout(timer);
    timer = null;
    f.setAttribute("src", "about:blank");
    stopPreview();
    setStopped(true);
  };
  const later = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      if (!stopped()) preview();
    }, CODE_PREVIEW_DELAY_MS);
  };
  onMount(() => {
    // OS13 (U2-2) : boîte modale : Tab reste dans la feuille, le tableau caché ne reçoit rien ; le focus revient à l'ouvreur.
    if (root !== undefined) onCleanup(inertBehind(root));
    area?.focus();
    preview();
  });
  onCleanup(() => {
    if (timer !== null) clearTimeout(timer);
    stopPreview();
  });

  const edit = (set: (v: string) => void) => (e: InputEvent & { currentTarget: HTMLTextAreaElement }): void => {
    set(e.currentTarget.value);
    setRefusal(null);
    later();
  };
  const leave = (): void => {
    props.onCancel();
  };
  const cancel = (): void => {
    if (changed()) setConfirming(true);
    else leave();
  };
  const submit = (): void => {
    const b = built();
    if (!b.ok) {
      setRefusal(b.message);
      return;
    }
    if (writing) return;
    const done = ini === null ? props.onPlace(b.block) : props.onSave(b.block, props.trusted || activated() ? "marquer" : "garder");
    if (done === undefined) return;
    // OS13 (U2-1) : la feuille n'est fermée qu'après une écriture réussie ; sinon le texte reste là, et c'est dit.
    writing = true;
    void done.catch(() => false).then((ok) => {
      writing = false;
      if (!ok) setRefusal("Le bloc n'a pas été enregistré. Votre texte est gardé ici : copiez-le avant de fermer.");
    });
  };
  const activate = (): void => {
    setAsking(false);
    setActivated(true);
    if (timer !== null) clearTimeout(timer);
    timer = null;
    if (!stopped()) preview();
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.isComposing) return;
    if (e.key === "Escape") {
      e.preventDefault();
      if (confirming()) setConfirming(false);
      else cancel();
    } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      submit();
    }
  };
  const zone = (id: string, label: string, value: () => string, set: (v: string) => void, rows: number, ref?: (el: HTMLTextAreaElement) => void): JSX.Element => (
    <div class="rb-code-zone">
      <label class="rb-code-label" for={id}>{label}</label>
      <textarea id={id} class="rb-code-field" ref={ref} rows={rows} value={value()} spellcheck={false} autocapitalize="off" autocomplete="off" wrap="soft" onInput={edit(set)} />
    </div>
  );
  return (
    <div ref={root} class="rb-code-sheet" data-code-sheet role="dialog" aria-modal="true" aria-label="Bloc de code" onKeyDown={onKey}>
      <header class="rb-code-head">
        <h2 class="rb-code-title"><Icon name="code-xml" />Bloc de code</h2>
        <div class="rb-code-actions">
          <button type="button" class="rb-code-button" data-code-cancel onClick={cancel}>Annuler</button>
          <button type="button" class="rb-code-button rb-code-primary" data-code-submit onClick={submit}>{ini === null ? "Poser" : "Enregistrer"}</button>
        </div>
      </header>
      <Show when={confirming()}>
        <div class="rb-code-confirm" role="alert">
          <span>Abandonner les changements de ce bloc ?</span>
          <button type="button" class="rb-code-button" onClick={() => setConfirming(false)}>Continuer à modifier</button>
          <button type="button" class="rb-code-button rb-code-primary" onClick={leave}>Abandonner</button>
        </div>
      </Show>
      <Show when={paused()}>
        <div class="rb-code-pause">
          <Show
            when={asking()}
            fallback={<>
              <span>Ce bloc est en pause : son programme ne s'exécute pas dans l'aperçu.</span>
              <button type="button" class="rb-code-button" data-code-activate onClick={() => setAsking(true)}>{TRUST_STEPS.bloc.ask}</button>
            </>}
          >
            <span role="alert">{TRUST_STEPS.bloc.warn}</span>
            <button type="button" class="rb-code-button" data-code-activate-no onClick={() => setAsking(false)}>{TRUST_STEPS.bloc.no}</button>
            <button type="button" class="rb-code-button rb-code-primary" data-code-activate-yes onClick={activate}>{TRUST_STEPS.bloc.yes}</button>
          </Show>
        </div>
      </Show>
      <Show when={stopped()}>
        <div class="rb-code-stopped" role="status">
          <span>{MSG_STOPPED}</span>
          <button type="button" class="rb-code-button" data-code-relaunch onClick={preview}>Relancer l'aperçu</button>
        </div>
      </Show>
      <Show when={message()}>{(m) => <p class="rb-code-message" role="alert">{m()}</p>}</Show>
      <div class="rb-code-body">
        <div class="rb-code-zones">
          {/* vocabulaire : identifiant de style, jamais montré */}
          {zone("rb-code-html", "Structure de la page", html, setHtml, 6, (el) => (area = el))}
          {zone("rb-code-css", "Mise en forme (CSS)", css, setCss, 4)}
          {zone("rb-code-js", "Programme (JavaScript)", js, setJs, 6)}
          {zone("rb-code-settings", "Réglages", settings, setSettings, 3)}
        </div>
        <div class="rb-code-preview" ref={host} aria-label="Aperçu" />
      </div>
    </div>
  );
}
