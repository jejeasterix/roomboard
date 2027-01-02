import { createEffect, createSignal, For, onCleanup, Show, type Accessor, type JSX } from "solid-js";
import type { DeviceSettings } from "../device-settings";
import { hasGeometry, LARGE_CONTACT_PX } from "../engine/input/contact";
import type { TouchEntry, TouchLog, TouchRefusal } from "../engine/input/contact-log";
import { TOOL_TABLE } from "../toolbar";
import { graphicsText, type GraphicsReadout } from "../engine/render/graphics";
import type { RendererDiagnostics } from "../engine/render/select";
import {
  cycleSetting,
  needsReload,
  settingLabel,
  settingsSearch,
  type EffectiveEchelons,
  type SettingKey,
  TRIAL_KEYS,
  type SettingsStore,
} from "../engine/settings";
import { LANGUES, type CodeLangue } from "../reconnaissance/langues";
import { siteHostOf } from "../web/web-sites";
import { Icon } from "./IconButton";
import "./settings.css";

export const RELOAD_DIRTY_MESSAGE = "Recharger : ce qui n'est pas enregistré (onglets, vidéo du tableau) sera perdu. Continuer ?";

export const DIAGNOSTIC_LABEL = "Diagnostic";
export const DIAGNOSTIC_HINT = "Essais de fluidité, relevé des touchers et état du dessin : utiles seulement si l'écran réagit mal.";

/** design-l4 (L4-14) : libellés du bouton du cadre de l'annotation. */
export const FRAME_LABELS = Object.freeze({ on: "Cadre de l'annotation : affiché", off: "Cadre de l'annotation : masqué" });

/** OG25 (déc. 26, 27) : libellés du bouton de la gomme automatique à la paume, repris par l'avis de Ctrl+Maj+H. */
export const PALM_ERASER_LABELS = Object.freeze({
  on: "Gomme automatique à la paume : active",
  off: "Gomme automatique à la paume : coupée",
});

export interface SupportSection {
  readonly version: string;
  readonly updates: boolean;
  report(): void;
}

/** OV81 : mots de la section « Version et panne ». */
export const SUPPORT_TEXT = Object.freeze({
  title: "Version et panne",
  installed: "Version installée :",
  updates: "Prévenir quand une nouvelle version existe",
  updatesHint: "Une fois par jour, RoomBoard interroge GitHub pour connaître la dernière version, sans envoyer ni votre nom ni vos tableaux.",
  report: "Enregistrer un rapport de panne",
  reportHint: "Un petit fichier à transmettre après une panne. Vous le lisez avant ; rien n'est envoyé tout seul.",
});

export interface SettingsPanelProps {
  readonly store: SettingsStore;
  readonly effective: Accessor<EffectiveEchelons>;
  readonly notes: readonly string[];
  readonly diagnostics: Accessor<RendererDiagnostics>;
  /** OR91 (A9) : relevé graphique de l'onglet montré, à lire pendant un essai sur écran interactif. */
  readonly graphics?: Accessor<GraphicsReadout>;
  search(): string;
  navigate(search: string): void;
  anyDirty(): boolean;
  confirm(message: string): Promise<boolean>;
  /** design-l4 (L4-14) : réglages de l'appareil ; donnés seulement avec la capacité d'annotation (H10) ; absents : aucun
   *  bouton du cadre. */
  readonly device?: DeviceSettings;
  /** OG25 (déc. 26) : réglage de la gomme automatique à la paume, sur toutes les plateformes ; absent : aucun bouton. */
  readonly palmEraser?: DeviceSettings;
  /** OJ85 (déc. 3) : relevé des derniers touchers de la fenêtre ; absent : aucune section. */
  readonly touchLog?: TouchLog;
  /** OI61 (D6) : remet les barres et le panneau d'options à leur place de départ ; n'écrit ni le profil ni le fichier. */
  readonly onResetBars: () => void;
  /** OU3 : sauvegarde et restauration ; absent (tests anciens) : aucune section. */
  readonly environment?: (what: "save" | "restore") => void;
  /** OV81 : version installée et rapport de panne ; `updates` : application de bureau Windows ou macOS. */
  readonly support?: SupportSection;
  /** OT37 (C13) : bouton « Fermer ». */
  close(): void;
}

/** OJ41 (T14 d'OI69) : mots montrés de la liste des sites autorisés. */
export const SITES_TEXT = Object.freeze({
  empty: "Aucune liste : toutes les pages web s'affichent.",
  filled: "Seuls ces sites s'affichent. Les autres restent en carte. La liste vaut pour l'adresse de départ : une page affichée peut mener ailleurs.",
  placeholder: "Adresse du site",
  bad: "Cette adresse n'est pas celle d'un site.",
  twice: "Ce site est déjà dans la liste.",
});

/** OJ85 (déc. 3) : mots du relevé des touchers (décision du 28/11 : aucun terme technique). */
export const TOUCH_LOG_TEXT = Object.freeze({
  title: "Relevé des touchers",
  empty: "Touchez l'écran avec un doigt, puis posez la paume à plat : la taille lue s'affiche ici.",
  rule: `La paume gomme à partir de ${LARGE_CONTACT_PX} px, ou avec trois doigts serrés.`,
  unsized: "l'écran ne donne pas la taille",
  eraser: "gomme",
  cancelled: "annulé par l'écran",
  clear: "Vider le relevé",
});

const REFUSAL_WORDS: Readonly<Record<Exclude<TouchRefusal["why"], "tool">, string>> = {
  late: "pas de gomme : taille atteinte trop tard",
  busy: "pas de gomme : un autre geste était en cours",
  off: "pas de gomme : gomme à la paume coupée",
  retouch: "pas de gomme : retouche d'image en cours",
};

const TOOL_NAMES: ReadonlyMap<string, string> = new Map(Object.values(TOOL_TABLE).map((t) => [t.choice, t.label]));
const toolName = (choice: string): string => TOOL_NAMES.get(choice) ?? choice;

/** Une ligne du relevé : taille (ou son absence), puis gomme, annulation, raison d'un refus. */
export function touchLine(e: TouchEntry): string {
  const parts = [hasGeometry(e) ? `${Math.round(e.width)} × ${Math.round(e.height)} px` : TOUCH_LOG_TEXT.unsized];
  if (e.eraser) parts.push(TOUCH_LOG_TEXT.eraser);
  if (e.cancelled) parts.push(TOUCH_LOG_TEXT.cancelled);
  const r = e.refusal;
  if (r !== undefined) parts.push(r.why === "tool" ? `pas de gomme avec l'outil ${toolName(r.tool)}` : REFUSAL_WORDS[r.why]);
  return parts.join(" · ");
}

/** OJ85 (déc. 3) : relevé des touchers ; suit le relevé tant que le panneau est ouvert. OT37 (25/12) : dans « Diagnostic »,
 *  plus sous l'interrupteur de la paume. */
function TouchReadout(props: { log: TouchLog }): JSX.Element {
  const [rows, setRows] = createSignal(props.log.entries());
  onCleanup(props.log.subscribe(() => setRows(props.log.entries())));
  return (
    <div class="rb-set-sub" data-section="releve-touchers">
      <Show when={rows().length === 0}>
        <p class="rb-set-hint">{TOUCH_LOG_TEXT.empty}</p>
      </Show>
      <p class="rb-set-hint">{TOUCH_LOG_TEXT.rule}</p>
      <ul class="rb-set-touches" aria-live="polite">
        <For each={rows()}>{(e) => <li data-toucher>{touchLine(e)}</li>}</For>
      </ul>
      <Show when={rows().length > 0}>
        <button type="button" class="rb-set-site-btn rb-set-wide" data-reglage="releve-vider" onClick={() => props.log.clear()}>
          <Icon name="trash-2" />
          <span>{TOUCH_LOG_TEXT.clear}</span>
        </button>
      </Show>
    </div>
  );
}

const WEBGL_WORDS = { on: "actif", off: "coupé", repli: "repli Canvas 2D" } as const;

/** Texte du `title` et de la note visible des réglages qui rechargent la page (É3, É4). */
const RELOAD_HINT = "Recharge la page : le dessin en cours est perdu";

/** OG39 : sections du panneau, dans l'ordre ; chaque clé de `SETTING_KEYS` dans l'une d'elles, dans
 *  le même ordre (le test « un bouton par réglage » le vérifie). */
const SAISIE: readonly SettingKey[] = ["finger", "palm"];
const RENDU: readonly SettingKey[] = ["prediction"];
/** OS17 : tout ce dont l'effet dépend du matériel, au même endroit. */
const ESSAIS: readonly SettingKey[] = ["inkTrail", "webgl", ...TRIAL_KEYS];

/** « Doigt : vue » → nom « Doigt », valeur « vue » ; le texte complet du bouton reste celui des essais. */
function splitLabel(text: string): readonly [string, string] {
  const at = text.indexOf(" : ");
  return at < 0 ? [text, ""] : [text.slice(0, at), text.slice(at + 3)];
}

/** Nom, séparateur (pas montré) et valeur d'une rangée : `textContent` = libellé complet. `hideValue` (interrupteur) :
 *  valeur ni montrée ni lue, `aria-checked` dit l'état et le nom accessible ne change pas à chaque appui. */
function RowText(props: { text: string; hideValue?: boolean; reload?: boolean }): JSX.Element {
  const parts = () => splitLabel(props.text);
  const hidden = (): "true" | undefined => (props.hideValue === true ? "true" : undefined);
  return (
    <>
      {/* Icône en tête de rangée : bord gauche entier, jamais après un texte de largeur fractionnaire (netteté § 10). */}
      <Show when={props.reload}>
        <Icon name="reset" />
      </Show>
      <span class="rb-set-name">{parts()[0]}</span>
      <span class="rb-sr" aria-hidden={hidden()}> : </span>
      <span class="rb-set-val" classList={{ "rb-sr": props.hideValue === true }} aria-hidden={hidden()}>{parts()[1]}</span>
    </>
  );
}

/** Section titrée du panneau (OG39) : icône Lucide et titre comme l'en-tête du panneau d'options, sans accordéon ; sans
 *  nom accessible, la section n'ajoute aucun repère `region` (le titre h3 suffit à la navigation). */
function Section(props: { id: string; icon: string; title: string; children: JSX.Element }): JSX.Element {
  return (
    <section class="rb-set-sec" data-section={props.id}>
      <h3 class="rb-set-h">
        <Icon name={props.icon} />
        <span>{props.title}</span>
      </h3>
      {props.children}
    </section>
  );
}

/** Interrupteur d'un réglage oui / non (OG39) : `role="switch"`, poignée à droite, état dit par `aria-checked`. */
function SwitchRow(props: { reglage: string; on: boolean; labels: { readonly on: string; readonly off: string }; toggle(): void }): JSX.Element {
  return (
    <button type="button" class="rb-set-row" role="switch" aria-checked={props.on} data-reglage={props.reglage} onClick={() => props.toggle()}>
      <RowText text={props.on ? props.labels.on : props.labels.off} hideValue />
      <span class="rb-set-knob" aria-hidden="true" />
    </button>
  );
}

export function SettingsPanel(props: SettingsPanelProps): JSX.Element {
  const [settings, setSettings] = createSignal(props.store.get());
  onCleanup(props.store.onChange(setSettings));
  const device = props.device;
  const [frame, setFrameShown] = createSignal(device?.frame() ?? true);
  if (device !== undefined) onCleanup(device.onChange(() => setFrameShown(device.frame())));
  const palmDevice = props.palmEraser;
  const [palmOn, setPalmOn] = createSignal(palmDevice?.palmEraser() ?? true);
  if (palmDevice !== undefined) onCleanup(palmDevice.onChange(() => setPalmOn(palmDevice.palmEraser())));

  const [updates, setUpdates] = createSignal(palmDevice?.updateNotice() ?? true);
  if (palmDevice !== undefined) onCleanup(palmDevice.onChange(() => setUpdates(palmDevice.updateNotice())));

  const [langue, setLangue] = createSignal<CodeLangue>(palmDevice?.textLanguage() ?? "fra");
  if (palmDevice !== undefined) onCleanup(palmDevice.onChange(() => setLangue(palmDevice.textLanguage())));

  const [sites, setSites] = createSignal<readonly string[]>(palmDevice?.webSites() ?? []);
  if (palmDevice !== undefined) onCleanup(palmDevice.onChange(() => setSites(palmDevice.webSites())));
  /** OT37 (§ 6) : replié à chaque ouverture ; ce qu'il porte ne parle pas à un enseignant. */
  const [diag, setDiag] = createSignal(false);
  const [siteText, setSiteText] = createSignal("");
  const [siteError, setSiteError] = createSignal("");
  const addSite = (dev: DeviceSettings): void => {
    const host = siteHostOf(siteText());
    if (host === null) return void setSiteError(SITES_TEXT.bad);
    if (dev.webSites().includes(host)) return void setSiteError(SITES_TEXT.twice);
    dev.setWebSites([...dev.webSites(), host]);
    setSiteText("");
    setSiteError("");
  };

  const click = async (key: SettingKey): Promise<void> => {
    const next = cycleSetting(props.store.get(), key);
    if (!needsReload(key)) {
      props.store.set(next);
      return;
    }
    if (props.anyDirty() && !(await props.confirm(RELOAD_DIRTY_MESSAGE))) return;
    props.navigate(settingsSearch(next, props.search()));
  };

  const diagnostic = (): string => {
    const d = props.diagnostics();
    let text = `WebGL2 : ${WEBGL_WORDS[d.webgl]}`;
    if (d.lost) text += " · contexte perdu";
    if (d.badColors.length > 0) text += ` · couleurs refusées : ${d.badColors.join(", ")}`;
    return text;
  };

  /** Rangée d'un réglage du moteur : un appui passe à la valeur suivante (`cycleSetting`), comme avant OG39. */
  const engineRow = (key: SettingKey): JSX.Element => {
    const reload = needsReload(key);
    return (
      <button
        type="button"
        class="rb-set-row"
        data-reglage={key}
        title={reload ? RELOAD_HINT : undefined}
        aria-describedby={reload ? "reglages-recharge" : undefined}
        onClick={() => void click(key)}
      >
        <RowText text={settingLabel(key, settings(), props.effective())} reload={reload} />
      </button>
    );
  };

  return (
    <div id="reglages" class="rb-settings" role="group" aria-labelledby="reglages-titre">
      <header class="rb-set-head">
        <h2 id="reglages-titre">Réglages</h2>
        <button type="button" class="rb-set-close" data-reglages-close onClick={() => props.close()}>
          Fermer
        </button>
      </header>
      <Section id="saisie" icon="hand" title="Stylet et doigt">
        <For each={SAISIE}>{engineRow}</For>
        <Show when={palmDevice}>
          {(dev) => <SwitchRow reglage="gomme-paume" on={palmOn()} labels={PALM_ERASER_LABELS} toggle={() => void dev().setPalmEraser(!dev().palmEraser())} />}
        </Show>
      </Section>
      <Show when={palmDevice}>
        {(dev) => (
          <Section id="texte" icon="scan-text" title="Lecture du texte">
            <label class="rb-set-select">
              <span class="rb-set-name">Langue du texte</span>
              <span class="rb-set-selectbox">
                <select
                  data-reglage="langue-texte"
                  ref={(el) => createEffect(() => { el.value = langue(); })}
                  onChange={(e) => void dev().setTextLanguage(e.currentTarget.value as CodeLangue)}
                >
                  <For each={LANGUES}>{(l) => <option value={l.code}>{l.nom}</option>}</For>
                </select>
                <Icon name="chevron-down" />
              </span>
            </label>
          </Section>
        )}
      </Show>
      <Show when={palmDevice}>
        {(dev) => (
          <Section id="pages-web" icon="globe" title="Pages web">
            <p class="rb-set-hint" id="reglages-sites-aide">{sites().length === 0 ? SITES_TEXT.empty : SITES_TEXT.filled}</p>
            <ul class="rb-set-sites">
              <For each={sites()}>
                {(site) => (
                  <li class="rb-set-site">
                    <span class="rb-set-site-name">{site}</span>
                    <button type="button" class="rb-set-site-btn" data-reglage="site-retirer" data-site={site} aria-label={`Retirer ${site}`} onClick={() => void dev().setWebSites(dev().webSites().filter((x) => x !== site))}>
                      <Icon name="trash-2" />
                      <span>Retirer</span>
                    </button>
                  </li>
                )}
              </For>
            </ul>
            <div class="rb-set-add">
              <input
                type="text"
                class="rb-set-input"
                data-reglage="site-nouveau"
                aria-label="Adresse d'un site à autoriser"
                aria-describedby="reglages-sites-aide"
                placeholder={SITES_TEXT.placeholder}
                autocapitalize="off"
                autocomplete="off"
                spellcheck={false}
                value={siteText()}
                onInput={(e) => { setSiteText(e.currentTarget.value); setSiteError(""); }}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSite(dev()); } }}
              />
              <button type="button" class="rb-set-site-btn" data-reglage="site-ajouter" onClick={() => addSite(dev())}>
                <Icon name="plus" />
                <span>Ajouter</span>
              </button>
            </div>
            <p class="rb-set-hint rb-set-error" role="alert" hidden={siteError() === ""}>{siteError()}</p>
          </Section>
        )}
      </Show>
      <Show when={device}>
        {(dev) => (
          <Section id="annotation" icon="annotate" title="Annotation">
            <SwitchRow reglage="cadre" on={frame()} labels={FRAME_LABELS} toggle={() => void dev().setFrame(!dev().frame())} />
          </Section>
        )}
      </Show>
      <Show when={props.environment}>
        {(open) => (
          <Section id="sauvegarde" icon="hard-drive-download" title="Sauvegarde">
            <button type="button" class="rb-set-row" data-reglage="sauvegarder" onClick={() => open()("save")}>
              Sauvegarder mon environnement
            </button>
            <button type="button" class="rb-set-row" data-reglage="restaurer" onClick={() => open()("restore")}>
              Restaurer une sauvegarde
            </button>
            <p class="rb-set-hint">Pour retrouver vos réglages, vos profils et votre bibliothèque sur un autre ordinateur, sans compte.</p>
          </Section>
        )}
      </Show>
      <Section id="barres" icon="reset" title="Barres">
        <button type="button" class="rb-set-row" data-reglage="barres-reset" onClick={() => props.onResetBars()}>
          Remettre les barres à leur place
        </button>
      </Section>
      <Show when={props.support}>
        {(support) => (
          <Section id="version" icon="circle-help" title={SUPPORT_TEXT.title}>
            <p class="rb-set-hint" data-version>{SUPPORT_TEXT.installed} {support().version}</p>
            <Show when={support().updates ? palmDevice : undefined}>
              {(dev) => (
                <>
                  <SwitchRow reglage="nouvelle-version" on={updates()} labels={{ on: SUPPORT_TEXT.updates, off: SUPPORT_TEXT.updates }} toggle={() => void dev().setUpdateNotice(!dev().updateNotice())} />
                  <p class="rb-set-hint">{SUPPORT_TEXT.updatesHint}</p>
                </>
              )}
            </Show>
            <button type="button" class="rb-set-row" data-reglage="rapport" onClick={() => support().report()}>
              {SUPPORT_TEXT.report}
            </button>
            <p class="rb-set-hint">{SUPPORT_TEXT.reportHint}</p>
          </Section>
        )}
      </Show>
      <section class="rb-set-sec" data-section="diagnostic">
        <button type="button" class="rb-set-row" data-diagnostic aria-expanded={diag()} aria-controls="reglages-diagnostic" onClick={() => setDiag(!diag())}>
          <span class="rb-set-name">{DIAGNOSTIC_LABEL}</span>
          <Icon name={diag() ? "chevron-up" : "chevron-down"} />
        </button>
        <p class="rb-set-hint">{DIAGNOSTIC_HINT}</p>
        <div id="reglages-diagnostic" class="rb-set-diag" hidden={!diag()}>
          <Section
            // vocabulaire : identifiant de la section (ancre et essais), jamais montré
            id="rendu"
            icon="pen-line"
            title="Affichage de l'encre"
          >
            <For each={RENDU}>{engineRow}</For>
          </Section>
          <Section id="essais" icon="sliders-horizontal" title="Essais de fluidité">
            <p class="rb-set-hint">Leur effet dépend de l'écran : essayer un seul à la fois. « Image gardée pendant les gestes » est déjà allumée.</p>
            <For each={ESSAIS}>{engineRow}</For>
            <p id="reglages-recharge" class="rb-set-hint">{RELOAD_HINT}</p>
          </Section>
          <Show when={props.touchLog}>
            {(log) => (
              <Section id="touchers" icon="hand" title={TOUCH_LOG_TEXT.title}>
                <TouchReadout log={log()} />
              </Section>
            )}
          </Show>
          <footer class="rb-set-foot">
            <span id="echelons-notes" hidden={props.notes.length === 0}>{props.notes.join(" · ")}</span>
            <p id="webgl-diagnostic">{diagnostic()}</p>
            <Show when={props.graphics}>{(read) => <p id="releve-graphique">{graphicsText(read()())}</p>}</Show>
          </footer>
        </div>
      </section>
    </div>
  );
}
