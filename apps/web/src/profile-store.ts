import { MAX_JSON_DEPTH, valueTooDeep } from "./json-depth";
import { parseProfile, serializeProfile, type Profile } from "./toolbar";
import { upgradeProfile } from "./profile-upgrade";
import { DEFAULT_PROFILE_ID } from "./toolbar-profiles";

export interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
export const PROFILES_KEY = "roomboard.profils";
export const ACTIVE_KEY = "roomboard.profil-actif";
/** Copie du texte brut d'une liste de profils illisible, faite avant de l'écraser. */
export const BACKUP_KEY = "roomboard.profils-secours";
/** Place de la n-ième copie (depuis 0) : une liste illisible de plus n'écrase pas les copies déjà faites. */
export const backupKey = (n: number): string => (n === 0 ? BACKUP_KEY : `${BACKUP_KEY}-${n + 1}`);

export interface ProfileStore {
  list(): readonly Profile[];
  get(id: string): Profile | null;
  /** Vrai pour un profil livré, copié ou non. */
  isBuiltin(id: string): boolean;
  /** Vrai si une copie de l'utilisateur remplace le profil livré `id`. */
  hasOverride(id: string): boolean;
  /** Ajoute ou remplace ; un id livré crée ou remplace sa copie. Lève si l'écriture échoue (mémoire alors inchangée). */
  save(p: Profile): void;
  /** Retire un profil de l'utilisateur ; lève pour un id livré (passer par `revert`) ou si l'écriture échoue. */
  remove(id: string): void;
  /** Retire la copie du profil livré `id` (sans copie : rien) ; lève pour un id non livré ou si l'écriture échoue. */
  revert(id: string): void;
  /** Retire tous les profils de l'utilisateur et toutes les copies ; profil actif → `defaut`. Faux si le stockage n'a pas pu être effacé (mémoire vidée quand même). */
  resetAll(): boolean;
  activeId(): string;
  /** Rend `id` actif ; lève pour un id inconnu. Faux si le choix n'a pas pu être écrit (il reste en mémoire). */
  setActive(id: string): boolean;
  warnings(): readonly string[];
  /** OU3 : profils gardés que cette version ne sait pas lire. */
  unreadable(): readonly { readonly id: string; readonly label: string }[];
  /** OU3 : relit le stockage. */
  reload(): void;
  /** À dire à l'utilisateur au démarrage : des profils gardés sur l'appareil n'ont pas pu être lus (X1-6) ; null sinon. */
  notice(): string | null;
}

/** `kv` null (stockage absent ou qui lève) : mémoire seule. */
export const UNREADABLE_PROFILE_MESSAGE = "Un profil enregistré sur cet appareil n'a pas pu être lu : il n'apparaît pas dans la liste, et il est conservé.";
export const LOST_PROFILE_MESSAGE = "Un profil enregistré sur cet appareil n'a pas pu être lu : il n'apparaît pas dans la liste, et le prochain enregistrement le supprimera.";
export const UNREADABLE_LIST_MESSAGE = "Les profils enregistrés sur cet appareil n'ont pas pu être lus : une copie en est gardée avant tout nouvel enregistrement.";

/**
 * Magasin des profils (T89, C1 DAC1-2). Les profils livrés sont figés ; une copie de même `id` les remplace dans
 * `list()` et `get()`, à la même place (U11, P5), et `revert` la retire. Le stockage ne contient que les profils de
 * l'utilisateur et ces copies. Aucun fichier ni boîte ici : import et export passent par `profile-file.ts` (HC2-12).
 */
export function createProfileStore(kv: KeyValue | null, builtins: readonly Profile[], removed: (id: string) => void = () => undefined): ProfileStore {
  const warnings: string[] = [];
  const builtinIds = new Set(builtins.map((b) => b.id));
  /** Profils de l'utilisateur et copies des livrés, dans l'ordre d'enregistrement. */
  let saved: Profile[] = [];
  let active: string | null = null;

  const read = (key: string): string | null => {
    if (kv === null) return null;
    try {
      return kv.getItem(key);
    } catch (e) {
      warnings.push(`stockage illisible : ${String(e)}`);
      return null;
    }
  };
  /** Faux si l'écriture a échoué (avertissement noté) ; vrai sans stockage : il n'y a rien à garder. */
  const write = (key: string, value: string): boolean => {
    if (kv === null) return true;
    try {
      kv.setItem(key, value);
      return true;
    } catch (e) {
      warnings.push(`stockage non écrit (${key}) : ${String(e)}`);
      return false;
    }
  };
  const erase = (key: string): boolean => {
    if (kv === null) return true;
    try {
      kv.removeItem(key);
      return true;
    } catch (e) {
      warnings.push(`stockage non effacé (${key}) : ${String(e)}`);
      return false;
    }
  };

  /** Entrées refusées à la lecture, réécrites telles quelles : un enregistrement ne les efface pas (X1-6). */
  let unread: unknown[] = [];
  /** Texte brut d'une liste illisible, pas encore copié sous `BACKUP_KEY`. */
  let unreadableList: string | null = null;
  /** Vrai dès qu'une liste illisible a été lue : l'avis reste dû après la copie. */
  let listUnreadable = false;
  /** Lit le stockage ; OU3 : relu après une restauration, qui écrit les profils sans passer par ce magasin. */
  const load = (): void => {
    saved = [];
    unread = [];
    unreadableList = null;
    listUnreadable = false;
    const raw = read(PROFILES_KEY);
    if (raw !== null) {
      let arr: unknown;
      try {
        arr = JSON.parse(raw);
      } catch (e) {
        warnings.push(`profils stockés illisibles : ${String(e)}`);
      }
      if (arr !== undefined && !Array.isArray(arr)) warnings.push("profils stockés illisibles : tableau attendu");
      if (!Array.isArray(arr)) {
        unreadableList = raw;
        listUnreadable = true;
      }
      if (Array.isArray(arr)) {
        for (const entry of arr) {
          const r = parseProfile(entry);
          if ("errors" in r) {
            warnings.push(`profil stocké écarté : ${r.errors.join(" ; ")}`);
            unread.push(entry);
          } else if (saved.some((u) => u.id === r.profile.id)) {
            warnings.push(`profil stocké écarté : ${r.profile.id} en double`);
          } else {
            // OI76 : boutons livrés depuis l'écriture du profil, en mémoire ; écrits au prochain « Enregistrer ».
            saved.push(upgradeProfile(r.profile, builtins));
            warnings.push(...r.warnings);
          }
        }
      }
    }
    active = read(ACTIVE_KEY);
  };
  load();

  /** Écrit `next` d'abord (sérialisation et stockage peuvent lever) ; la mémoire ne change qu'une fois l'écriture faite.
   *  Un profil trop imbriqué (OG45) lève avant `JSON.stringify`, sans compter sur le débordement de pile. */
  const commit = (next: Profile[], kept: unknown[] = unread): void => {
    const json = next.map(serializeProfile);
    const deep = json.findIndex((p) => valueTooDeep(p));
    if (deep >= 0) throw new RangeError(`profil ${next[deep]!.id} trop imbriqué (plus de ${MAX_JSON_DEPTH} niveaux)`);
    const text = JSON.stringify([...json, ...kept.filter((e) => !valueTooDeep(e))]);
    if (kv !== null) {
      // La copie d'abord : si elle échoue, la liste d'origine n'est pas écrasée.
      if (unreadableList !== null) {
        let n = 0;
        while (![null, unreadableList].includes(kv.getItem(backupKey(n)))) n++;
        kv.setItem(backupKey(n), unreadableList);
      }
      unreadableList = null;
      kv.setItem(PROFILES_KEY, text);
    }
    saved = next;
    unread = kept;
  };
  const copyOf = (id: string): Profile | undefined => saved.find((p) => p.id === id);
  /** Chaque livré à sa place, remplacé par sa copie s'il en a une, puis les profils de l'utilisateur. */
  const all = (): Profile[] => [...builtins.map((b) => copyOf(b.id) ?? b), ...saved.filter((p) => !builtinIds.has(p.id))];

  return {
    notice() {
      const messages = [
        ...(listUnreadable ? [UNREADABLE_LIST_MESSAGE] : []),
        ...(unread.some((e) => !valueTooDeep(e)) ? [UNREADABLE_PROFILE_MESSAGE] : []),
        ...(unread.some((e) => valueTooDeep(e)) ? [LOST_PROFILE_MESSAGE] : []),
      ];
      return messages.length > 0 ? messages.join(" ") : null;
    },
    list: () => all(),
    get: (id) => all().find((p) => p.id === id) ?? null,
    isBuiltin: (id) => builtinIds.has(id),
    hasOverride: (id) => builtinIds.has(id) && copyOf(id) !== undefined,
    save(input) {
      // OI76 : un profil importé sans marque reçoit les boutons livrés depuis ; la marque est écrite avec lui.
      const p = upgradeProfile(input, builtins);
      const next = copyOf(p.id) !== undefined ? saved.map((u) => (u.id === p.id ? p : u)) : [...saved, p];
      // Le profil enregistré remplace l'entrée illisible de même id.
      commit(next, unread.filter((e) => (e as { id?: unknown } | null)?.id !== p.id));
    },
    remove(id) {
      if (builtinIds.has(id)) throw new Error(`profil livré : ${id} ne se supprime pas (revert retire sa copie)`);
      commit(saved.filter((u) => u.id !== id));
      if (active === id) active = null;
      removed(id);
    },
    revert(id) {
      if (!builtinIds.has(id)) throw new Error(`profil non livré : ${id} (rien à rétablir)`);
      if (copyOf(id) === undefined) return;
      commit(saved.filter((u) => u.id !== id));
      removed(id);
    },
    resetAll() {
      const gone = [...saved.map((u) => u.id), ...unread.flatMap((e) => { const id = (e as { id?: unknown } | null)?.id; return typeof id === "string" ? [id] : []; })];
      saved = [];
      active = null;
      unread = [];
      unreadableList = null;
      listUnreadable = false;
      const profilesErased = erase(PROFILES_KEY);
      const activeErased = erase(ACTIVE_KEY);
      let backupErased = true;
      for (let n = 0; n === 0 || read(backupKey(n)) !== null; n++) backupErased = erase(backupKey(n)) && backupErased;
      if (profilesErased) for (const id of gone) removed(id);
      return profilesErased && activeErased && backupErased;
    },
    activeId() {
      return active !== null && all().some((p) => p.id === active) ? active : DEFAULT_PROFILE_ID;
    },
    setActive(id) {
      if (!all().some((p) => p.id === id)) throw new Error(`profil inconnu : ${id}`);
      active = id;
      return write(ACTIVE_KEY, id);
    },
    warnings: () => warnings,
    unreadable: () =>
      unread.flatMap((e) => {
        const { id, label } = (e ?? {}) as { id?: unknown; label?: unknown };
        return typeof id === "string" && id !== "" ? [{ id, label: typeof label === "string" && label !== "" ? label : id }] : [];
      }),
    reload: load,
  };
}

export function browserKeyValue(w: { readonly localStorage?: Storage }): KeyValue | null {
  try {
    return w.localStorage ?? null;
  } catch {
    return null;
  }
}
