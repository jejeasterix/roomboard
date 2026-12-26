/** L'environnement rangé sur ce poste (OU3) : profils et réglages dans le stockage local, le reste dans la bibliothèque. */
import { parseBackground } from "../app/my-backgrounds";
import { DIE_FILE, fileOfDie, readDie } from "../app/my-dice";
import type { LibraryFiles } from "../platform/library-files";
import { profileFromText, profileToFile } from "../profile-file";
import { createProfileStore, type KeyValue, type ProfileStore } from "../profile-store";
import type { Profile } from "../toolbar";
import { ITEM_END, ITEM_ENDS, JSON_END, PROFILE_END, renamed, SETTINGS_ID, settingsFile, settingsOf, THUMB_END } from "./content";
import { SAVED_SETTINGS } from "./inventory";
import type { EnvElement, EnvFile, EnvironmentPlace } from "./place";

export interface DeviceParts {
  readonly kv: KeyValue;
  readonly builtins: readonly Profile[];
  readonly roots: Readonly<Record<"resource" | "background" | "die", LibraryFiles>>;
}
const SETTINGS: EnvElement = { kind: "settings", id: SETTINGS_ID, name: "Réglages" };
const UNREADABLE = { unreadable: "damaged" } as const;
const isRoot = (kind: EnvElement["kind"]): kind is keyof DeviceParts["roots"] => kind === "resource" || kind === "background" || kind === "die";
const gone = (e: EnvElement): Error => new Error(`${e.name} n'est plus sur cet appareil`);

export function createDevicePlace(d: DeviceParts): EnvironmentPlace {
  const store = (): ProfileStore => createProfileStore(d.kv, d.builtins);
  const text = async (files: LibraryFiles, path: string): Promise<string> => files.read(path).then((b) => b.text()).catch(() => "");
  const drop = async (files: LibraryFiles, paths: readonly string[]): Promise<void> => {
    for (const p of paths) await files.remove(p).catch(() => undefined); // absent : rien à retirer
  };
  /** Fichiers d'un fond : `<id>.<fin sans barre>`, jamais ceux de « <id>.autre ». */
  const ofBackground = async (id: string): Promise<string[]> =>
    (await d.roots.background.list()).flatMap((p) => (!p.dir && p.path.startsWith(`${id}.`) && (p.path === `${id}${THUMB_END}` || !p.path.slice(id.length + 1).includes(".")) ? [p.path] : []));
  const revisions = async (id: string): Promise<number[]> =>
    (await d.roots.die.list()).flatMap((p) => { const m = DIE_FILE.exec(p.path); return m !== null && m[1] === id ? [Number(m[2])] : []; }).sort((a, b) => b - a);
  const settings = (): Record<string, string> => Object.fromEntries(SAVED_SETTINGS.flatMap((k) => { const v = d.kv.getItem(k); return v === null ? [] : [[k, v]]; }));

  async function listRoots(): Promise<EnvElement[]> {
    const out: EnvElement[] = [];
    const listed = await d.roots.resource.list();
    const present = new Set(listed.map((p) => p.path));
    for (const p of listed) {
      if (p.dir || !p.path.endsWith(ITEM_END)) continue;
      const id = p.path.slice(0, -ITEM_END.length);
      let name = id.slice(id.lastIndexOf("/") + 1);
      try {
        const about = present.has(`${id}${ITEM_ENDS[1]!}`) ? (JSON.parse(await text(d.roots.resource, `${id}${ITEM_ENDS[1]!}`)) as { name?: unknown } | null) : null;
        if (typeof about?.name === "string" && about.name !== "") name = about.name;
      } catch {
        // compagnon illisible : le nom du fichier
      }
      out.push({ kind: "resource", id, name });
    }
    // Un identifiant est pris dès qu'un fichier le porte : une image rangée à la main dans « Fonds » n'est jamais écrasée.
    const held = await d.roots.background.list();
    const abouts = new Set(held.map((p) => p.path).filter((p) => p.endsWith(JSON_END)));
    const bases = new Set(held.flatMap((p) => (p.dir ? [] : [p.path.endsWith(THUMB_END) ? p.path.slice(0, -THUMB_END.length) : p.path.replace(/\.[^./]*$/, "")])));
    for (const id of bases) {
      if (!abouts.has(`${id}${JSON_END}`)) {
        out.push({ kind: "background", id, name: id, unreadable: "foreign" });
        continue;
      }
      const b = parseBackground(`${id}${JSON_END}`, await text(d.roots.background, `${id}${JSON_END}`));
      out.push(b === null ? { kind: "background", id, name: id, ...UNREADABLE } : { kind: "background", id, name: b.name });
    }
    const dice = new Map<string, number>();
    for (const p of await d.roots.die.list()) {
      const m = DIE_FILE.exec(p.path);
      if (m !== null) dice.set(m[1]!, Math.max(Number(m[2]), dice.get(m[1]!) ?? 0));
    }
    for (const [id, rev] of dice) {
      const die = readDie(id, rev, await text(d.roots.die, fileOfDie({ id, rev })));
      out.push(die === null ? { kind: "die", id, name: "Dé illisible", ...UNREADABLE } : { kind: "die", id, name: die.draft.name });
    }
    return out;
  }

  return {
    async list() {
      const s = store();
      return [
        ...(Object.keys(settings()).length === 0 ? [] : [SETTINGS]),
        ...s.list().filter((p) => !s.isBuiltin(p.id) || s.hasOverride(p.id)).map((p): EnvElement => ({ kind: "profile", id: p.id, name: p.label })),
        ...s.unreadable().map((p): EnvElement => ({ kind: "profile", id: p.id, name: p.label, ...UNREADABLE })),
        ...(await listRoots()),
      ];
    },
    async read(e) {
      if (e.unreadable !== undefined) throw new Error(`${e.name} ne peut pas être lu`);
      if (e.kind === "settings") return [settingsFile(settings())];
      if (e.kind === "profile") {
        const p = store().get(e.id);
        if (p === null) throw gone(e);
        return [{ suffix: PROFILE_END, data: new Blob([profileToFile(p).text]) }];
      }
      if (e.kind === "die") {
        const rev = (await revisions(e.id))[0];
        if (rev === undefined) throw gone(e);
        return [{ suffix: JSON_END, data: await d.roots.die.read(fileOfDie({ id: e.id, rev })) }];
      }
      const files = d.roots[e.kind];
      const main = `${e.id}${e.kind === "resource" ? ITEM_END : JSON_END}`;
      const first = await files.read(main);
      const others = e.kind === "background" ? (await ofBackground(e.id)).filter((p) => p !== main) : ITEM_ENDS.slice(1).map((s) => `${e.id}${s}`);
      const rest = await Promise.all(others.map(async (p): Promise<EnvFile | null> =>
        files.read(p).then((data) => ({ suffix: p.slice(e.id.length), data }), async (err: unknown) => {
          if ((await files.list()).some((x) => x.path === p)) throw err; // présent et refusé : ce n'est pas une ressource sans vignette
          return null;
        })));
      return [{ suffix: main.slice(e.id.length), data: first }, ...rest.filter((f) => f !== null)];
    },
    async write(e, given) {
      const s = e.kind === "profile" ? store() : null;
      const files = await renamed(e, given, (id) => d.builtins.some((b) => b.id === id));
      if (e.kind === "settings") {
        const values = (await settingsOf(files)) ?? {};
        for (const k of SAVED_SETTINGS) {
          const v = values[k];
          if (v === undefined) d.kv.removeItem(k);
          else d.kv.setItem(k, v);
        }
      } else if (s !== null) {
        const r = profileFromText(await files[0]!.data.text());
        if ("errors" in r) throw new Error(r.errors.join(" ; "));
        s.save(r.profile);
      } else if (e.kind === "die") {
        const old = await revisions(e.id);
        await d.roots.die.write(fileOfDie({ id: e.id, rev: (old[0] ?? 0) + 1 }), files[0]!.data);
        await drop(d.roots.die, old.map((rev) => fileOfDie({ id: e.id, rev })));
      } else if (isRoot(e.kind)) {
        const root = d.roots[e.kind];
        const before = e.kind === "background" ? await ofBackground(e.id) : ITEM_ENDS.map((end) => `${e.id}${end}`);
        for (const f of files) await root.write(`${e.id}${f.suffix}`, f.data);
        const now = new Set(files.map((f) => `${e.id}${f.suffix}`));
        await drop(root, before.filter((p) => !now.has(p)));
      }
    },
    async remove(e) {
      if (e.kind === "settings") for (const k of SAVED_SETTINGS) d.kv.removeItem(k);
      else if (e.kind === "profile") {
        const s = store();
        if (s.get(e.id) === null) return;
        if (s.isBuiltin(e.id)) s.revert(e.id);
        else s.remove(e.id);
      } else if (e.kind === "die") await drop(d.roots.die, (await revisions(e.id)).map((rev) => fileOfDie({ id: e.id, rev })));
      // Le fichier principal en premier : sans lui, l'élément n'existe plus.
      else if (e.kind === "resource") await drop(d.roots.resource, ITEM_ENDS.map((end) => `${e.id}${end}`));
      else await drop(d.roots.background, (await ofBackground(e.id)).sort((a) => (a === `${e.id}${JSON_END}` ? -1 : 1)));
    },
  };
}
