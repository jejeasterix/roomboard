// OJ7 : fenêtres du temps enregistrées dans le `.roomboard` (entrée `fenetres.json`, écrite et lue côté page).
import { unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { decodeFenetres, encodeFenetres, FENETRES_ENTRY, fenetresOf, withFenetres, type Fenetres } from "./fenetres-file";

const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
const base = (): Uint8Array => zipSync({ "manifest.json": [enc('{"format":"roomboard"}'), { level: 6, mtime: new Date(1980, 0, 1) }], "document.ybin": [new Uint8Array([1, 2, 3, 4]), { level: 0, mtime: new Date(1980, 0, 1) }] });
const sample = (): Fenetres => ({
  version: 1,
  time: [
    { tab: "timer", rect: { x: 10, y: 20, w: 416, h: 560 }, session: { countdown: { phase: "paused", durationMs: 600000, leftMs: 123000 }, stopwatch: { elapsedMs: 0, laps: [] }, clock: { look: "hands", exercise: false, minutes: 0 }, ends: { sound: false, blink: true, nextPage: true } } },
    { tab: "clock", rect: null, session: { countdown: { phase: "ready", durationMs: 300000, leftMs: 300000 }, stopwatch: { elapsedMs: 0, laps: [] }, clock: { look: "digits", exercise: true, minutes: 435 }, ends: { sound: true, blink: true, nextPage: false } } },
  ],
});

describe("fenetres.json dans le conteneur", () => {
  it("un fichier sans l'entrée s'ouvre à l'identique : aucune fenêtre", () => {
    expect(fenetresOf(base())).toBeNull();
  });
  it("aller-retour : l'entrée s'ajoute, les autres entrées restent intactes", () => {
    const out = withFenetres(base(), sample());
    expect(fenetresOf(out)).toEqual(sample());
    const all = unzipSync(out);
    expect(Object.keys(all).sort()).toEqual(["document.ybin", FENETRES_ENTRY, "manifest.json"].sort());
    expect([...all["document.ybin"]!]).toEqual([1, 2, 3, 4]);
    expect(new TextDecoder().decode(all["manifest.json"]!)).toBe('{"format":"roomboard"}');
  });
  it("sans fenêtre : le fichier n'est pas touché, octet pour octet", () => {
    const b = base();
    expect(withFenetres(b, null)).toBe(b);
    expect(withFenetres(b, { version: 1, time: [] })).toBe(b);
  });
  it("une entrée déjà présente est remplacée, pas doublée", () => {
    const once = withFenetres(base(), sample());
    const twice = withFenetres(once, { version: 1, time: [sample().time[1]!] });
    expect(fenetresOf(twice)?.time).toHaveLength(1);
    expect(Object.keys(unzipSync(twice)).filter((n) => n === FENETRES_ENTRY)).toHaveLength(1);
  });
  it("contenu abîmé, version inconnue ou valeur hors bornes : ignoré, jamais d'erreur", () => {
    expect(decodeFenetres(enc("pas du json"))).toBeNull();
    expect(decodeFenetres(enc('{"version":2,"time":[]}'))).toBeNull();
    const bad = JSON.stringify({ version: 1, time: [{ tab: "autre", rect: null, session: {} }, ...sample().time] });
    expect(decodeFenetres(enc(bad))?.time).toHaveLength(2);
    expect(decodeFenetres(encodeFenetres(sample()))).toEqual(sample());
  });
  it("un octet quelconque n'est pas un ZIP : rendu tel quel", () => {
    const junk = new Uint8Array([1, 2, 3]);
    expect(withFenetres(junk, sample())).toBe(junk);
    expect(fenetresOf(junk)).toBeNull();
  });
});
