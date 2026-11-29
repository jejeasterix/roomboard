/**
 * OH45 (#2, #12, #18, #20 à #23, #32) : barre de l'instrument choisi, sur le patron de la barre d'objet (OG41) : posée
 * par `placeObjectBar` dans `.rb-stages`, racine ajoutée à la main. « Tracer » grisé tant que la pipette, le rognage ou
 * l'orbite sont ouverts ; chaque réglage est une étape (`store.apply`) et reste sur le poste (`store.setPrefs`).
 * Clavier : ← → Début Fin, Entrée ; Échap rend le focus à l'instrument ; les touches du moteur s'arrêtent à la barre.
 */
import { For, Show, createEffect, createSignal, onCleanup, onMount, type Accessor, type JSX } from "solid-js";
import { ENGINE_KEYS } from "../app/table-picker";
import { worldToScreen } from "../engine/camera";
import type { ToolContext } from "../engine/tools/tool";
import { defOf } from "../instruments/kinds";
import type { Instrument, InstrumentPrefs } from "../instruments/model";
import type { InstrumentStore } from "../instruments/store";
import { TRACE_BLOCKED_TEXT, traceTo } from "../instruments/trace";
import { IconButton } from "./IconButton";
import { instrumentGeo, type InstrumentEngine } from "./InstrumentLayer";
import { placeObjectBar, type Rect } from "./island-place";

export const INSTRUMENT_BAR_LABEL = "Réglages de l'instrument";
export interface BarItem {
  readonly id: string;
  readonly label: string;
  readonly icon: string | null;
  readonly pressed: boolean | null;
  readonly disabled: boolean;
  run(): void;
}
export interface BarContext {
  readonly store: InstrumentStore;
  readonly engine: InstrumentEngine;
  readonly doc: ToolContext["doc"];
  readonly notify?: ((text: string) => void) | undefined;
}

export function barItems(i: Instrument, ctx: BarContext): BarItem[] {
  const { store, engine, doc } = ctx;
  const def = defOf(i.kind);
  const geo = instrumentGeo(engine.camera(), doc, i, store.prefs().unit);
  const item = (id: string, label: string, icon: string | null, pressed: boolean | null, run: () => void, disabled = false): BarItem => ({ id, label, icon, pressed, disabled, run });
  const setting = (patch: Partial<Instrument>, pref: Partial<InstrumentPrefs>) => (): void => {
    store.apply(i.id, { ...i, ...patch });
    store.setPrefs(pref);
  };
  const trace = (label: string): BarItem =>
    item("trace", label, "pen-line", null, () => {
      if (engine.traceBlocked()) return void ctx.notify?.(TRACE_BLOCKED_TEXT);
      traceTo(engine, def.trace(i, geo));
    }, engine.traceBlocked());
  const out: BarItem[] = [];
  if (i.kind === "ruler" || i.kind === "set-square") {
    out.push(trace("Tracer"), item("next-edge", "Bord suivant", "next", null, () => store.apply(i.id, { ...i, edge: (i.edge + 1) % def.edges(i, geo).length })));
  }
  if (i.kind === "ruler" && geo.scale.cell !== null) {
    out.push(item("unit-cm", "cm", null, geo.scale.unit === "cm", setting({ unit: "cm" }, { unit: "cm" })), item("unit-cases", "cases", null, geo.scale.unit === "cases", setting({ unit: "cases" }, { unit: "cases" })));
  }
  if (i.kind === "set-square") {
    const toggle = (want: "45" | "30-60") => (): void => {
      if (i.square === want) return;
      store.apply(i.id, def.adjust(i, 1, geo.scale));
      store.setPrefs({ square: want });
    };
    out.push(item("square-45", "45°", null, i.square === "45", toggle("45")), item("square-30-60", "30° et 60°", null, i.square === "30-60", toggle("30-60")));
  }
  if (i.kind === "protractor") {
    out.push(
      item("half", "Demi-cercle", null, i.half, setting({ half: true, mark: Math.min(180, i.mark) }, { half: true })),
      item("full", "Cercle entier", null, !i.half, setting({ half: false }, { half: false })),
      item("shape-arc", "Arc", null, i.shape === "arc", setting({ shape: "arc" }, { shape: "arc" })),
      item("shape-sector", "Secteur", null, i.shape === "sector", setting({ shape: "sector" }, { shape: "sector" })),
      item("shape-closed-arc", "Arc fermé", null, i.shape === "closed-arc", setting({ shape: "closed-arc" }, { shape: "closed-arc" })),
      trace("Tracer"),
    );
  }
  if (i.kind === "compass") out.push(trace("Tracer le cercle"));
  out.push(item("snap", "Tourner de 15° en 15°", "rotate-ccw", store.prefs().snap, () => store.setPrefs({ snap: !store.prefs().snap })));
  out.push(item("put-away", "Ranger", "close", null, () => store.remove(i.id)));
  return out;
}

export interface InstrumentBarProps {
  readonly engine: Accessor<InstrumentEngine>;
  readonly doc: Accessor<ToolContext["doc"]>;
  readonly store: Accessor<InstrumentStore>;
  readonly stage: Accessor<HTMLElement>;
  readonly mount: HTMLElement;
  readonly obstacles: Accessor<readonly Rect[]>;
  notify?(text: string): void;
}

export function InstrumentBar(props: InstrumentBarProps): JSX.Element {
  const [tick, bump] = createSignal(undefined, { equals: false });
  createEffect(() => {
    const e = props.engine();
    const s = props.store();
    const offCam = e.onCamera(() => bump());
    const offState = e.onState(() => bump());
    const offStore = s.subscribe(() => bump());
    bump();
    onCleanup(() => {
      offCam();
      offState();
      offStore();
    });
  });
  const chosen = (): Instrument | null => {
    tick();
    const s = props.store();
    const id = s.chosen();
    const i = id === null ? null : s.get(id);
    return i !== null && i.page === props.engine().state().page ? i : null;
  };
  const items = (): BarItem[] => {
    const i = chosen();
    return i === null ? [] : barItems(i, { store: props.store(), engine: props.engine(), doc: props.doc(), notify: props.notify });
  };
  const measure = (): string => {
    const i = chosen();
    return i === null ? "" : defOf(i.kind).measure(i, instrumentGeo(props.engine().camera(), props.doc(), i, props.store().prefs().unit).scale, null);
  };
  const ids = (): string[] => items().map((it) => it.id);
  const itemOf = (id: string): BarItem | undefined => items().find((it) => it.id === id);

  const onKey = (e: KeyboardEvent): void => {
    const buttons = [...root.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
    const k = buttons.indexOf(e.target as HTMLButtonElement);
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      props.mount.querySelector<HTMLElement>(`[data-instrument="${props.store().chosen() ?? ""}"]`)?.focus?.();
      return;
    }
    const next = e.key === "ArrowRight" ? k + 1 : e.key === "ArrowLeft" ? k - 1 : e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1 : null;
    if (next !== null && buttons.length > 0) {
      e.preventDefault();
      buttons[Math.max(0, Math.min(buttons.length - 1, next))]!.focus();
    }
    if (!e.ctrlKey && !e.metaKey && ENGINE_KEYS.has(e.key)) e.stopPropagation();
  };

  const place = (): void => {
    const i = chosen();
    if (i === null) return;
    const cam = props.engine().camera();
    const shapes = defOf(i.kind).hitShapes(i, instrumentGeo(cam, props.doc(), i, props.store().prefs().unit));
    const corners = shapes.flatMap((h) => (h.kind === "poly" ? [...h.pts] : [[h.c[0] - h.r, h.c[1] - h.r] as const, [h.c[0] + h.r, h.c[1] + h.r] as const]));
    if (corners.length === 0) return;
    const s = props.stage().getBoundingClientRect();
    const m = props.mount.getBoundingClientRect();
    const pts = corners.map(([x, y]) => worldToScreen(cam, x, y)).map(([x, y]) => [x + s.left - m.left, y + s.top - m.top] as const);
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const frame: Rect = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    const r = root.getBoundingClientRect();
    const obstacles = props.obstacles().map((o) => ({ x: o.x - m.left, y: o.y - m.top, w: o.w, h: o.h }));
    const at = placeObjectBar(frame, { w: r.width, h: r.height }, { w: m.width, h: m.height }, [], obstacles);
    root.style.left = `${at.left}px`;
    root.style.top = `${at.top}px`;
  };
  createEffect(() => {
    tick();
    ids();
    queueMicrotask(place);
  });

  const root = (
    <div
      class="rb-instrument-bar rb-bar"
      role="toolbar"
      aria-label={INSTRUMENT_BAR_LABEL}
      data-instrument-bar
      data-shown={ids().length > 0 ? "1" : "0"}
      onKeyDown={onKey}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Show when={measure() !== ""}>
        <span class="rb-instrument-measure" data-instrument-measure role="status">{measure()}</span>
      </Show>
      <For each={ids()}>
        {(id) => (
          <IconButton
            icon={itemOf(id)?.icon ?? null}
            label={itemOf(id)?.label ?? ""}
            pressed={itemOf(id)?.pressed ?? null}
            disabled={itemOf(id)?.disabled ?? false}
            onPress={() => itemOf(id)?.run()}
          />
        )}
      </For>
    </div>
  ) as HTMLDivElement;
  onMount(() => props.mount.appendChild(root));
  onCleanup(() => root.remove());
  return null;
}
