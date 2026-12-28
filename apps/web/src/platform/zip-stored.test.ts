import { unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { crc32 } from "./png-encode";
import { blobSource, openZipStored, zipWriter, ZIP_DAMAGED, ZIP_TOO_LARGE } from "./zip-stored";

const bytes = async (b: Blob): Promise<Uint8Array<ArrayBuffer>> => new Uint8Array(await b.arrayBuffer());
const text = (s: string): Blob => new Blob([s]);
async function sample(): Promise<Blob> {
  const w = zipWriter();
  await w.add("manifest.json", text("{}"));
  await w.add("ressources/Été/fraction.rbitem", text("abc"));
  await w.add("vide", text(""));
  return w.finish("application/zip");
}
const open = async (b: Uint8Array<ArrayBuffer>) => openZipStored(blobSource(new Blob([b])));

describe("zip-stored (OU3)", () => {
  it("la somme en deux tranches égale la somme d'un bloc", () => {
    const b = new TextEncoder().encode("sauvegarde complète");
    expect(crc32(b.subarray(7), crc32(b.subarray(0, 7)))).toBe(crc32(b));
  });
  it("aller et retour, noms accentués compris ; un autre lecteur lit le même fichier", async () => {
    const zip = await sample();
    const z = await openZipStored(blobSource(zip));
    expect(z.entries).toEqual([{ path: "manifest.json", size: 2 }, { path: "ressources/Été/fraction.rbitem", size: 3 }, { path: "vide", size: 0 }]);
    expect(await (await z.read("ressources/Été/fraction.rbitem")).text()).toBe("abc");
    expect(new TextDecoder().decode(unzipSync(await bytes(zip))["ressources/Été/fraction.rbitem"])).toBe("abc");
  });
  it("tronqué à n'importe quel octet : refusé", async () => {
    const all = await bytes(await sample());
    for (let n = 0; n < all.length; n++) await expect(open(all.slice(0, n)), `${n} octets`).rejects.toThrow(ZIP_DAMAGED);
  });
  it("un octet du contenu changé : refusé à la lecture", async () => {
    const all = await bytes(await sample());
    const at = 30 + "manifest.json".length;
    all[at]! ^= 1;
    await expect((await open(all)).read("manifest.json")).rejects.toThrow(ZIP_DAMAGED);
  });
  it("une entrée compressée est refusée : rien ne se déplie", async () => {
    await expect(open(zipSync({ a: new Uint8Array(1_000_000) }, { level: 9 }) as Uint8Array<ArrayBuffer>)).rejects.toThrow(ZIP_DAMAGED);
  });
  it("deux entrées sur les mêmes octets, ou un nom en double, sont refusées", async () => {
    const w = zipWriter();
    await w.add("a", text("xxxx"));
    await w.add("b", text("yyyy"));
    const all = await bytes(w.finish(""));
    const v = new DataView(all.buffer);
    const second = all.length - 22 - 47;
    const shared = all.slice();
    new DataView(shared.buffer).setUint32(second + 42, 0, true);
    await expect(open(shared)).rejects.toThrow(ZIP_DAMAGED);
    expect(v.getUint32(second, true)).toBe(0x02014b50);
    all[second + 46] = "a".charCodeAt(0);
    await expect(open(all)).rejects.toThrow(ZIP_DAMAGED);
  });
  it("au-delà de la taille ou du nombre permis, l'écriture s'arrête", async () => {
    const w = zipWriter({ bytes: 200, entries: 2 });
    await w.add("a", text("x"));
    await expect(w.add("b", text("x".repeat(200)))).rejects.toThrow(ZIP_TOO_LARGE);
    const n = zipWriter({ bytes: 10_000, entries: 1 });
    await n.add("a", text("x"));
    await expect(n.add("b", text("x"))).rejects.toThrow(ZIP_TOO_LARGE);
  });
});
