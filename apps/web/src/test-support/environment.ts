/** Environnement d'essai (OU3) : un poste neuf en mémoire, et de quoi le remplir. */
import { createMyBackgrounds } from "../app/my-backgrounds";
import { createMyDice, type MyDice } from "../app/my-dice";
import { createMemoryLibraryFiles, type LibraryFiles } from "../platform/library-files";
import { createProfileStore, type KeyValue } from "../profile-store";
import { BUILTIN_PROFILES } from "../toolbar-profiles";
import type { DeviceParts } from "../environment/device-place";

export function memoryKv(start: Record<string, string> = {}): KeyValue & { readonly map: Map<string, string> } {
  const map = new Map(Object.entries(start));
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
}
export interface TestDevice extends DeviceParts {
  readonly kv: ReturnType<typeof memoryKv>;
}
export const newDevice = (make: (root: "mine" | "backgrounds" | "dice") => LibraryFiles = createMemoryLibraryFiles): TestDevice => ({
  kv: memoryKv(),
  builtins: BUILTIN_PROFILES,
  roots: { resource: make("mine"), background: make("backgrounds"), die: make("dice") },
});
/** Tout ce que garde un poste, octets compris : deux postes égaux ont le même texte. */
export async function dump(d: TestDevice): Promise<Record<string, string>> {
  const out: Record<string, string> = Object.fromEntries(d.kv.map);
  for (const r of Object.values(d.roots))
    for (const p of await r.list()) out[`${r.root}/${p.path}`] = p.dir ? "dossier" : [...new Uint8Array(await (await r.read(p.path)).arrayBuffer())].join(",");
  return out;
}
export const PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
export const png = (): Blob => new Blob([PNG], { type: "image/png" });

export async function addResource(files: LibraryFiles, path: string, name: string, content = `contenu de ${name}`): Promise<void> {
  await files.write(`${path}.rbitem`, new Blob([content]));
  // vocabulaire : nom de fichier, jamais montré
  await files.write(`${path}.rbitem.json`, new Blob([JSON.stringify({ name, keywords: ["maths"], description: "", kind: "fragment" }, null, 2)]));
  await files.write(`${path}.rbitem.png`, png());
}
export const diceOf = (files: LibraryFiles): MyDice => createMyDice(files, { now: () => "2026-12-26T10:00:00.000Z", shrink: async () => ({ blob: png(), w: 1, h: 1 }) });
export const backgroundsOf = (files: LibraryFiles) =>
  createMyBackgrounds(files, { now: () => "2026-12-26T10:00:00.000Z", probe: async () => ({ mime: "image/png", w: 1, h: 1 }), thumbnail: async () => png() });

/** Un enseignant qui a tout personnalisé. */
export async function fill(d: TestDevice): Promise<void> {
  const store = createProfileStore(d.kv, d.builtins);
  const base = store.get("defaut")!;
  store.save({ ...base, label: "Mon tableau" });
  store.save({ ...base, id: "ce2", label: "Classe de CE2", basedOn: "defaut" });
  store.setActive("ce2");
  d.kv.setItem("roomboard.instruments", '{"snap":false,"square":"45","half":false,"shape":"arc","unit":"cm"}');
  d.kv.setItem("roomboard.ilot.ce2.outils", '{"x":10,"y":20}');
  d.kv.setItem("roomboard.bloc.secret", "secret-du-poste");
  await addResource(d.roots.resource, "Fractions/Été/demi", "La moitié");
  await addResource(d.roots.resource, "alphabet", "Alphabet");
  await backgroundsOf(d.roots.background).addImage(png(), "Forêt");
  const dice = diceOf(d.roots.die);
  const picture = (await dice.picture(png(), "chat.png"))!;
  await dice.save({ name: "Animaux", faces: [{ type: "word", text: "chien" }, { type: "image", picture }, null, null, null, null] }, null);
}
