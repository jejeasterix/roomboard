// OJ7 : fenêtres du temps enregistrées dans le `.roomboard` (entrée `fenetres.dat`, écrite et lue côté page).
import { unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { decodeFenetres, encodeFenetres, FENETRES_ENTRY, FENETRES_MAX_BYTES, fenetresOf, readZipEntry, withFenetres, type Fenetres } from "./fenetres-file";

const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
const base = (): Uint8Array => zipSync({ "manifest.json": [enc('{"format":"roomboard"}'), { level: 6, mtime: new Date(1980, 0, 1) }], "document.ybin": [new Uint8Array([1, 2, 3, 4]), { level: 0, mtime: new Date(1980, 0, 1) }] });
const sample = (): Fenetres => ({
  version: 1,
  time: [
    { uid: "uid-a", tab: "timer", rect: { x: 10, y: 20, w: 416, h: 560 }, session: { countdown: { phase: "paused", durationMs: 600000, leftMs: 123000 }, stopwatch: { elapsedMs: 0, laps: [] }, clock: { look: "hands", exercise: false, minutes: 0 }, ends: { sound: false, blink: true, nextPage: true } } },
    { uid: "uid-b", tab: "clock", rect: null, session: { countdown: { phase: "ready", durationMs: 300000, leftMs: 300000 }, stopwatch: { elapsedMs: 0, laps: [] }, clock: { look: "digits", exercise: true, minutes: 435 }, ends: { sound: true, blink: true, nextPage: false } } },
  ],
});

describe("fenetres.dat dans le conteneur", () => {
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
  it("entrée plus grosse que la borne : jamais décompressée (OS10, W2-3)", () => {
    const bomb = zipSync({ [FENETRES_ENTRY]: new Uint8Array(FENETRES_MAX_BYTES + 1) });
    expect(bomb.length).toBeLessThan(1000);
    expect(readZipEntry(bomb, FENETRES_ENTRY)).toBeNull();
    expect(readZipEntry(zipSync({ [FENETRES_ENTRY]: new Uint8Array(FENETRES_MAX_BYTES) }), FENETRES_ENTRY)).toHaveLength(FENETRES_MAX_BYTES);
  });
  it("un octet quelconque n'est pas un ZIP : rendu tel quel", () => {
    const junk = new Uint8Array([1, 2, 3]);
    expect(withFenetres(junk, sample())).toBe(junk);
    expect(fenetresOf(junk)).toBeNull();
  });
});

describe("OT87 : séance par intervalles et sablier dans l'enregistrement", () => {
  const intervals = { shown: true, sound: false, plan: { prepareS: 10, workS: 20, restS: 10, reps: 8, sets: 1, setRestS: 60 }, elapsedMs: 75000 };
  const withIntervals = (v: unknown): Fenetres => {
    const s = sample();
    return { version: 1, time: [{ ...s.time[0]!, session: { ...s.time[0]!.session, intervals: v as typeof intervals, hourglass: true } }] };
  };
  it("aller-retour", () => {
    expect(decodeFenetres(encodeFenetres(withIntervals(intervals)))).toEqual(withIntervals(intervals));
  });
  it("séance abîmée ou hors bornes : écartée seule, la fenêtre et ses temps restent", () => {
    for (const bad of [null, 3, { ...intervals, plan: { ...intervals.plan, reps: 1e9 } }, { ...intervals, elapsedMs: -1 }]) {
      const back = decodeFenetres(encodeFenetres(withIntervals(bad)))!;
      expect(back.time).toHaveLength(1);
      expect(back.time[0]!.session.intervals).toBeUndefined();
      expect(back.time[0]!.session.countdown.leftMs).toBe(123000);
    }
  });
});

describe("OJ7 : identifiant stable de chaque fenêtre", () => {
  it("l'identifiant fait l'aller-retour", () => {
    const f = decodeFenetres(encodeFenetres(sample()))!;
    expect(f.time.map((t) => t.uid)).toEqual(["uid-a", "uid-b"]);
  });
  it("une entrée sans identifiant (écrite avant) en reçoit un à la lecture, distinct pour chaque fenêtre", () => {
    const old = { version: 1, time: sample().time.map(({ uid: _u, ...rest }) => rest) };
    const f = decodeFenetres(new TextEncoder().encode(JSON.stringify(old)))!;
    const ids = f.time.map((t) => t.uid);
    expect(ids).toHaveLength(2);
    expect(ids.every((u) => typeof u === "string" && u.length > 0)).toBe(true);
    expect(new Set(ids).size).toBe(2);
  });
});
