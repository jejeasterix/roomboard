/**
 * « Mes dés » (OT79) : dés à six faces de l'enseignant, à mots et à images, rangés sur l'appareil (racine « dice » de
 * `LibraryFiles` : IndexedDB, sur le web et dans la coque), jamais dans le document ni sur le réseau. Un dé est un seul fichier
 * `<id>.<version>.json`, images comprises : modifier écrit un fichier neuf, puis retire l'ancien ; un stockage plein ou une coupure
 * laisse toujours un dé entier. Lecture tolérante : un fichier abîmé est ignoré.
 */
import type { Die, DieFace, DieId, DiePicture, FaceMark } from "../chance/dice/kinds";
import { MY_LOOK } from "../chance/dice/look";
import { cleanWord } from "../chance/dice/words";
import { fromBase64, toBase64 } from "../platform/clipboard";
import { messageOf } from "../platform/controller";
import type { SmallImage } from "./face-image";
import { STORAGE_FULL_MESSAGE } from "../platform/idb";
import type { LibraryFiles } from "../platform/library-files";

export const MY_DICE_MAX = 24;
export const DIE_NAME_MAX = 30;
export const FACES = 6;
const FORMAT = "roomboard-die";
const SCHEMA = 1;
export const TOO_MANY_DICE = `Vous avez déjà ${MY_DICE_MAX} dés. Supprimez-en un pour en ajouter un autre.`;
export const DICE_FULL = "Il n'y a plus de place sur cet appareil : le dé n'est pas enregistré. Vos autres dés sont intacts.";

export type DraftFace = Extract<FaceMark, { readonly type: "word" | "image" }>;
export interface DieDraft {
  readonly name: string;
  /** Six places ; null : face vide. */
  readonly faces: readonly (DraftFace | null)[];
}
export interface MyDie extends Die {
  readonly draft: DieDraft;
}
export interface MyDiceDeps {
  now(): string;
  shrink(blob: Blob, name: string): Promise<SmallImage | null>;
  /** OV10 : l'enseignant vient de supprimer le dé `id`. */
  removed?(id: string): void;
  /** OV10 : les dés montrés sont-ils ceux du compte connecté ? Changé, rien de l'autre rangement ne reste en mémoire. */
  account?(): boolean;
}
export interface MyDice {
  /** Dés lus, du plus ancien au plus récent. */
  all(): readonly MyDie[];
  get(id: DieId): MyDie | undefined;
  load(): Promise<void>;
  /** Vrai après une première lecture réussie : un dé absent n'existe plus. */
  loaded(): boolean;
  /** `id` null : un dé neuf. Refus : une phrase pour l'enseignant, rien n'a changé. */
  save(draft: DieDraft, id: DieId | null): Promise<DieId>;
  copy(id: DieId): Promise<DieId>;
  /** Rend le retour en arrière. */
  remove(id: DieId): Promise<() => Promise<void>>;
  /** Image réduite ; null : pas une image lisible. */
  picture(blob: Blob, name: string): Promise<DiePicture | null>;
  onChange(listener: () => void): () => void;
  /** Dés commencés et quittés sans « Enregistrer » : proposés dans la liste tant que l'application est ouverte. */
  unfinished(): readonly Unfinished[];
  /** `ofAccount` : le rangement où le dé a été commencé, s'il n'est plus celui montré. */
  keepUnfinished(u: Unfinished, ofAccount?: boolean): void;
  /** Rangement lu par le dernier `load` : celui du compte ? */
  account(): boolean;
  dropUnfinished(u: Unfinished): void;
}
export interface Unfinished {
  /** Dé modifié ; null : un dé neuf. */
  readonly id: DieId | null;
  readonly draft: DieDraft;
  /** Version du dé quand on l'a ouvert (`parts[0].key`). */
  readonly key?: string;
}

export const emptyDraft = (): DieDraft => ({ name: "", faces: Array.from({ length: FACES }, () => null) });

/** Pourquoi ces faces ne font pas un dé ; null : elles en font un, aux chances égales. */
export function facesProblem(faces: readonly (DraftFace | null)[]): string | null {
  const n = faces.filter((f) => f !== null).length;
  if (n < 2) return "Remplissez au moins deux faces.";
  return FACES % n === 0 ? null : `Avec ${n} faces remplies, certaines sortiraient plus souvent que d'autres. Remplissez 2, 3 ou 6 faces.`;
}

/** Image d'une face ; son adresse vit autant que la page (300 Ko au plus, quelques dés). */
export function pictureOf(blob: Blob, name: string, w: number, h: number): DiePicture {
  let url: string | null = null;
  let img: HTMLImageElement | null = null;
  let wait: Promise<void> | null = null;
  const self: DiePicture = {
    name, blob, w, h,
    get url() { return (url ??= URL.createObjectURL(blob)); },
    image: () => img,
    ready: () =>
      (wait ??= (async () => {
        const i = new Image();
        i.src = self.url;
        await i.decode();
        img = i;
      })().catch(() => undefined)),
  };
  return self;
}

interface Stored {
  readonly id: string;
  readonly rev: number;
  readonly created: string;
  readonly draft: DieDraft;
}
const isText = (v: unknown): v is string => typeof v === "string";
const isSize = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

async function write(s: Stored): Promise<Blob> {
  const faces = await Promise.all(s.draft.faces.map(async (f) => {
    if (f === null) return null;
    if (f.type === "word") return { word: f.text };
    const { name, w, h, blob } = f.picture;
    return { image: { name, w, h, mime: blob.type, data: toBase64(new Uint8Array(await blob.arrayBuffer())) } };
  }));
  // vocabulaire : type technique, jamais montré
  return new Blob([JSON.stringify({ format: FORMAT, schema: SCHEMA, name: s.draft.name, created: s.created, faces })], { type: "application/json" });
}
function readFace(v: unknown): DraftFace | null {
  const o = (v ?? {}) as { word?: unknown; image?: { name?: unknown; w?: unknown; h?: unknown; mime?: unknown; data?: unknown } };
  if (isText(o.word) && cleanWord(o.word) !== "") return { type: "word", text: cleanWord(o.word) };
  const i = o.image;
  if (i === undefined || !isText(i.name) || !isText(i.mime) || !isText(i.data) || !isSize(i.w) || !isSize(i.h)) return null;
  const bytes = fromBase64(i.data);
  if (bytes === null) return null;
  return { type: "image", picture: pictureOf(new Blob([bytes as BlobPart], { type: i.mime }), i.name, i.w, i.h) };
}
/** Dé lu ; null : fichier abîmé. */
export function readDie(id: string, rev: number, text: string): Stored | null {
  try {
    const o = JSON.parse(text) as Record<string, unknown>;
    if (o["format"] !== FORMAT || o["schema"] !== SCHEMA || !isText(o["name"]) || !isText(o["created"]) || !Array.isArray(o["faces"])) return null;
    const l: unknown[] = o["faces"];
    const faces = Array.from({ length: FACES }, (_, i) => readFace(l[i]));
    return facesProblem(faces) === null ? { id, rev, created: o["created"], draft: { name: o["name"], faces } } : null;
  } catch {
    return null;
  }
}
const PREFIX = "x:";
/** `<id>.<version>.json` : la version la plus haute gagne. */
export const DIE_FILE = /^([\w-]+)\.(\d+)\.json$/;
// vocabulaire : nom de fichier, jamais montré
export const fileOfDie = (s: Pick<Stored, "id" | "rev">): string => `${s.id}.${s.rev}.json`;
/** Faces jouées : les faces remplies, répétées autant de fois l'une que l'autre. */
function dieOf(s: Stored): MyDie {
  const filled = s.draft.faces.filter((f) => f !== null);
  const faces = Array.from({ length: FACES }, (_, i): DieFace => ({ value: null, mark: filled[i % filled.length]! }));
  return { id: `${PREFIX}${s.id}`, label: s.draft.name, short: s.draft.name, numeric: false, draft: s.draft, parts: [{ key: `${s.id}.${s.rev}`, shape: "d6", faces, look: MY_LOOK }] };
}

export function createMyDice(files: LibraryFiles, deps: MyDiceDeps): MyDice {
  let kept: { readonly stored: Stored; readonly die: MyDie }[] = [];
  const listeners = new Set<() => void>();
  const set = (l: typeof kept): void => {
    kept = l.sort((a, b) => (a.stored.created < b.stored.created ? -1 : a.stored.created > b.stored.created ? 1 : 0));
    for (const f of listeners) f();
  };
  let started: readonly Unfinished[] = [];
  let read1 = false;
  const account = (): boolean => deps.account?.() ?? false;
  let shown = account();
  /** Dés du poste commencés, mis de côté pendant que le compte est montré ; ceux du compte ne survivent pas au départ. */
  let post: readonly Unfinished[] = [];
  /** Lectures et écritures l'une après l'autre : une lecture lente ne fait pas disparaître un dé enregistré pendant ce temps. */
  let last: Promise<unknown> = Promise.resolve();
  const queued = <T>(run: () => Promise<T>): Promise<T> => {
    const p = last.then(run, run);
    last = p.catch(() => undefined);
    return p;
  };
  /** Versions gardées d'un dé, relues sur l'appareil : un autre onglet du navigateur a pu écrire. */
  const versions = async (id: string): Promise<number[]> => (await files.list()).flatMap((p) => { const m = DIE_FILE.exec(p.path); return m !== null && m[1] === id ? [Number(m[2])] : []; });
  const forget = async (id: string, revs: readonly number[]): Promise<void> => {
    for (const rev of revs) await files.remove(fileOfDie({ id, rev }));
  };
  const find = (id: DieId) => kept.find((k) => k.die.id === id);
  /** Nom libre ; le début se raccourcit, jamais ce qui distingue deux dés. */
  const freeName = (base: string, end = ""): string => {
    for (let i = 1; ; i++) {
      const tail = i === 1 ? end : `${end} ${i}`;
      const name = `${[...base].slice(0, DIE_NAME_MAX - tail.length).join("").trimEnd()}${tail}`;
      if (!kept.some((k) => k.die.label === name)) return name;
    }
  };
  /** Écrit la version neuve, puis retire l'ancienne : à tout instant, un fichier entier existe. */
  /** `above` : version à dépasser, celle d'un dé rendu après sa suppression. */
  async function store(next: Omit<Stored, "rev">, above = 0): Promise<DieId> {
    const old = kept.find((k) => k.stored.id === next.id);
    if (old === undefined && kept.length >= MY_DICE_MAX) throw new Error(TOO_MANY_DICE);
    const before = await versions(next.id);
    const s: Stored = { ...next, rev: Math.max(above, ...before) + 1 };
    try {
      await files.write(fileOfDie(s), await write(s));
    } catch (e) {
      throw new Error(messageOf(e).includes(STORAGE_FULL_MESSAGE) ? DICE_FULL : `Le dé n'est pas enregistré : ${messageOf(e)}`, { cause: e });
    }
    await forget(s.id, before).catch(() => undefined); // la version la plus haute gagne à la lecture
    const die = dieOf(s);
    set([...kept.filter((k) => k.stored.id !== s.id), { stored: s, die }]);
    return die.id;
  }
  const save = (draft: DieDraft, id: DieId | null): Promise<DieId> => {
    const problem = facesProblem(draft.faces);
    if (problem !== null) return Promise.reject(new Error(problem));
    const old = id === null ? undefined : find(id);
    const name = [...draft.name.replace(/\s+/g, " ").trim()].slice(0, DIE_NAME_MAX).join("");
    const next = {
      id: old?.stored.id ?? crypto.randomUUID(),
      created: old?.stored.created ?? deps.now(),
      draft: { name: name === "" ? (old?.die.label ?? freeName("Mon dé")) : name, faces: draft.faces },
    };
    return queued(() => store(next));
  };
  return {
    all: () => kept.map((k) => k.die),
    get: (id) => find(id)?.die,
    loaded: () => read1,
    load: () => queued(async () => {
      if (account() !== shown) {
        [shown, kept] = [account(), []];
        [post, started] = shown ? [started, []] : [[], post];
      }
      const top = new Map<string, Stored>();
      for (const p of await files.list()) {
        const m = DIE_FILE.exec(p.path);
        if (p.dir || m === null) continue;
        const [id, rev] = [m[1]!, Number(m[2])];
        if ((top.get(id)?.rev ?? 0) >= rev) continue;
        const now = kept.find((k) => k.stored.id === id && k.stored.rev === rev)?.stored;
        const s = now ?? readDie(id, rev, await files.read(p.path).then((b) => b.text()).catch(() => ""));
        if (s !== null) top.set(id, s);
      }
      set([...top.values()].map((stored) => kept.find((k) => k.stored === stored) ?? { stored, die: dieOf(stored) }));
      read1 = true;
    }),
    save,
    copy: (id) => queued(async () => {
      const from = find(id);
      if (from === undefined) throw new Error("Ce dé n'existe plus.");
      const name = freeName(from.die.label.replace(/ \(copie\)( \d+)?$/, ""), " (copie)");
      return store({ id: crypto.randomUUID(), created: deps.now(), draft: { ...from.stored.draft, name } });
    }),
    async remove(id) {
      const gone = find(id);
      if (gone === undefined) return async () => undefined;
      const from = account();
      await queued(async () => {
        await forget(gone.stored.id, await versions(gone.stored.id));
        set(kept.filter((k) => k.stored.id !== gone.stored.id));
        deps.removed?.(gone.stored.id);
      });
      // Retour en arrière : jamais vers un autre rangement que celui d'où le dé vient.
      return async () => void (await queued(async () => (account() === from ? store(gone.stored, gone.stored.rev) : undefined)));
    },
    async picture(blob, name) {
      const small = await deps.shrink(blob, name);
      return small === null ? null : pictureOf(small.blob, name.replace(/\.[^.]*$/, "") || "image", small.w, small.h);
    },
    onChange(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    unfinished: () => started,
    account: () => shown,
    keepUnfinished(u, ofAccount = shown) {
      if (ofAccount !== shown) {
        if (!ofAccount) post = [...post, u];
        return;
      }
      started = [...started.filter((x) => x !== u), u];
      set(kept);
    },
    dropUnfinished(u) {
      started = started.filter((x) => x !== u);
      set(kept);
    },
  };
}
