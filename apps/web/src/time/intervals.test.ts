import { describe, expect, it } from "vitest";
import * as iv from "./intervals";

const TABATA: iv.IntervalPlan = { prepareS: 10, workS: 20, restS: 10, reps: 8, sets: 1, setRestS: 60 };
const kinds = (p: iv.IntervalPlan): string => iv.phasesOf(p).map((x) => x.kind).join(" ");

describe("séance par intervalles (OT87)", () => {
  it("les phases dans l'ordre : préparation, effort et repos, sans repos après le dernier effort d'une série (D7)", () => {
    expect(kinds({ ...TABATA, reps: 2, sets: 2 })).toBe("prepare work rest work set-rest work rest work");
    expect(iv.totalMs(TABATA)).toBe((10 + 8 * 20 + 7 * 10) * 1000);
  });
  it("une durée à zéro : la phase n'existe pas", () => {
    expect(kinds({ ...TABATA, prepareS: 0, restS: 0, reps: 2 })).toBe("work work");
    expect(kinds({ ...TABATA, reps: 1, sets: 2, setRestS: 0 })).toBe("prepare work work");
  });
  it("la place se lit sur le temps : phase, répétition, reste, phase suivante", () => {
    const at = iv.placeAt(TABATA, 75_000); // 10 + 2 × 30 = 70 : troisième effort
    expect(at).toMatchObject({ kind: "work", rep: 3, set: 1, leftMs: 15_000, next: { kind: "rest", ms: 10_000 } });
    expect(iv.placeAt(TABATA, 70_000)).toMatchObject({ kind: "work", rep: 3, leftMs: 20_000 });
    expect(iv.placeAt({ ...TABATA, reps: 1, sets: 2 }, 95_000)).toMatchObject({ kind: "work", rep: 1, set: 2 });
    expect(iv.placeAt(TABATA, iv.totalMs(TABATA))).toMatchObject({ kind: "done", leftMs: 0, next: null });
  });
  it("marche, pause, reprise : relues sur l'horloge ; finie : le bouton repart du début", () => {
    let r = iv.toggle(iv.newRun(TABATA), 1000);
    expect(iv.position(r, 5000)).toBe(4000);
    r = iv.toggle(r, 5000);
    expect(iv.position(r, 99_000)).toBe(4000);
    r = iv.toggle(r, 10_000);
    expect(iv.position(r, 11_000)).toBe(5000);
    expect(iv.position(r, 9_999_999)).toBe(iv.totalMs(TABATA));
    r = iv.settleEnd(r, 9_999_999);
    expect([r.startedAt, iv.stateOf(r)]).toEqual([null, "done"]);
    expect(iv.position(iv.toggle(r, 10_000_000), 10_001_000)).toBe(1000);
  });
  it("phase suivante : le début de la suivante, la marche continue ; après la dernière, terminé", () => {
    const r = iv.skip(iv.toggle(iv.newRun(TABATA), 0), 4000);
    expect(iv.position(r, 4000)).toBe(10_000);
    expect(r.startedAt).toBe(4000);
    const last = iv.settleEnd(iv.skip({ ...r, startedAt: 0, carriedMs: iv.totalMs(TABATA) - 500 }, 0), 0);
    expect(iv.stateOf(last)).toBe("done");
  });
  it("signaux : trois brefs avant chaque changement, puis celui de la phase qui commence ; la fin", () => {
    expect(iv.lastSignal(TABATA, 6999, 7000)).toEqual({ atMs: 7000, cue: "tick" });
    expect(iv.lastSignal(TABATA, 9999, 10_000)).toEqual({ atMs: 10_000, cue: "work" });
    expect(iv.lastSignal(TABATA, 29_999, 30_000)).toEqual({ atMs: 30_000, cue: "rest" });
    expect(iv.lastSignal(TABATA, iv.totalMs(TABATA) - 1, iv.totalMs(TABATA))).toEqual({ atMs: iv.totalMs(TABATA), cue: "end" });
    expect(iv.lastSignal(TABATA, 1000, 6000)).toBeNull();
    // Sans préparation, le départ est un effort : il s'entend.
    expect(iv.lastSignal({ ...TABATA, prepareS: 0 }, -1, 0)).toEqual({ atMs: 0, cue: "work" });
    expect(iv.lastSignal(TABATA, -1, 0)).toBeNull();
    // Repos de 2 s (fichier modifié) : le repos s'annonce, aucun bref ne le cache.
    expect(iv.lastSignal({ ...TABATA, restS: 2 }, 29_999, 30_000)?.cue).toBe("rest");
    // Le repos entre les séries sonne comme un repos.
    expect(iv.lastSignal({ ...TABATA, prepareS: 0, reps: 1, sets: 2 }, 19_999, 20_000)?.cue).toBe("rest");
    expect(iv.nextSignalMs(TABATA, 0)).toBe(7000);
    expect(iv.nextSignalMs(TABATA, 7000)).toBe(8000);
    expect(iv.nextSignalMs(TABATA, iv.totalMs(TABATA))).toBeNull();
  });
  it("réglages par pas : 5 s, puis 15, puis 30 ; bornés ; l'aller et le retour passent par les mêmes valeurs", () => {
    const up = (p: iv.IntervalPlan, f: keyof iv.IntervalPlan, by: 1 | -1 = 1): number => iv.stepPlan(p, f, by)[f];
    expect(up(TABATA, "workS")).toBe(25);
    expect(up({ ...TABATA, workS: 60 }, "workS")).toBe(75);
    expect(up({ ...TABATA, workS: 60 }, "workS", -1)).toBe(55);
    expect(up({ ...TABATA, workS: 180 }, "workS")).toBe(210);
    expect(up({ ...TABATA, workS: 5 }, "workS", -1)).toBe(5);
    expect(up({ ...TABATA, reps: 30 }, "reps")).toBe(30);
    expect(iv.canStepPlan({ ...TABATA, reps: 30 }, "reps", 1)).toBe(false);
  });
  it("modèles : 30 s et 30 s, 20 s et 10 s huit fois ; tous dans les bornes", () => {
    const plans = iv.MODELS.map((m) => m.plan);
    expect(plans.some((p) => p.workS === 30 && p.restS === 30)).toBe(true);
    expect(plans.some((p) => p.workS === 20 && p.restS === 10 && p.reps === 8)).toBe(true);
    for (const p of plans) expect(iv.readPlan(p)).toEqual(p);
  });
  it("réglages lus d'un fichier : hors bornes ou abîmés : refusés", () => {
    expect(iv.readPlan({ ...TABATA, reps: 0 })).toBeNull();
    expect(iv.readPlan({ ...TABATA, workS: "20" })).toBeNull();
    expect(iv.readPlan(null)).toBeNull();
  });
  it("durées en clair", () => {
    expect(iv.formatSeconds(30)).toBe("30 s");
    expect(iv.formatSeconds(60)).toBe("1 min");
    expect(iv.formatSeconds(75)).toBe("1 min 15");
    expect(iv.formatLeft(20_000)).toBe("20");
    expect(iv.formatLeft(59_001)).toBe("1:00");
    expect(iv.formatLeft(75_000)).toBe("1:15");
    expect(iv.formatTotal(240_000)).toBe("4:00");
    expect(iv.formatTotal(3_725_000)).toBe("1:02:05");
  });
});
