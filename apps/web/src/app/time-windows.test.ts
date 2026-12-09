// OJ7 : plusieurs fenêtres du temps, chacune sa séance, sa place, sa fermeture ; enregistrées puis rouvertes.
import { describe, expect, it } from "vitest";
import { withFenetres, fenetresOf } from "./fenetres-file";
import { zipSync } from "fflate";
import { cascadeRect, createTimeWindows } from "./time-windows";
import type { TimeSessionDeps } from "./time-session";

function deps(): TimeSessionDeps & { t: number } {
  const d = { t: 1000, now: () => d.t, wallClock: () => new Date(2026, 0, 1, 10, 20), schedule: () => () => {}, chime: () => null, nextPage: () => {} };
  return d;
}
const area = { min: { w: 384, h: 520 }, area: { w: 1600, h: 900 } };

describe("fenêtres du temps multiples", () => {
  it("chaque ouverture crée une fenêtre neuve, avec sa séance", () => {
    const w = createTimeWindows(deps());
    const a = w.add("timer");
    const b = w.add("timer");
    expect(w.list()).toHaveLength(2);
    expect(a.id).not.toBe(b.id);
    a.session.run({ type: "preset", min: 10 });
    expect(a.session.countdown().durationMs).toBe(600000);
    expect(b.session.countdown().durationMs).toBe(300000);
  });
  it("fermer l'une ne ferme que celle-là", () => {
    const w = createTimeWindows(deps());
    const a = w.add("timer");
    const b = w.add("clock");
    w.close(a.id);
    expect(w.list().map((x) => x.id)).toEqual([b.id]);
    expect(b.session.tab()).toBe("clock");
  });
  it("la place se décale en cascade et se reborne dans la zone", () => {
    const home = { x: 1000, y: 100, w: 416, h: 560 };
    const r0 = cascadeRect(home, 0, area);
    const r1 = cascadeRect(home, 1, area);
    expect(r1.x).not.toBe(r0.x);
    expect(r1.y).toBeGreaterThan(r0.y);
    const far = cascadeRect(home, 40, area);
    expect(far.x + far.w).toBeLessThanOrEqual(1600 + 32);
    expect(far.y).toBeGreaterThanOrEqual(0);
  });
  it("deux horloges, deux chronos, deux minuteurs réglés autrement : enregistrés puis rouverts", () => {
    const d = deps();
    const w = createTimeWindows(d);
    const m1 = w.add("timer");
    const m2 = w.add("timer");
    const c1 = w.add("stopwatch");
    const c2 = w.add("stopwatch");
    const h1 = w.add("clock");
    const h2 = w.add("clock");
    m1.session.run({ type: "preset", min: 3 });
    m2.session.run({ type: "preset", min: 10 });
    m2.session.run({ type: "start" });
    d.t += 4000; // le minuteur 2 tourne (70 s au moment d'enregistrer) : enregistré arrêté, avec son reste du moment
    m2.session.setEnds({ sound: false, nextPage: true });
    c1.session.run({ type: "watch-toggle" });
    d.t += 65_000;
    c1.session.run({ type: "lap" });
    c1.session.run({ type: "watch-toggle" });
    c2.session.run({ type: "watch-toggle" });
    d.t += 1000;
    c2.session.run({ type: "watch-toggle" });
    h1.session.run({ type: "clock-set", minutes: 435 });
    h1.session.run({ type: "clock-look", look: "digits" });
    h2.session.run({ type: "clock-mode", exercise: false });
    w.place(m1.id, { x: 50, y: 60, w: 420, h: 580 });
    const bytes = withFenetres(zipSync({ "manifest.json": enc() }), { version: 1, time: w.snapshot() });
    const back = createTimeWindows(deps());
    back.restore(fenetresOf(bytes)!.time);
    const l = back.list();
    expect(l.map((x) => x.session.tab())).toEqual(["timer", "timer", "stopwatch", "stopwatch", "clock", "clock"]);
    expect(l[0]!.session.countdown().durationMs).toBe(180000);
    expect(l[1]!.session.countdown()).toMatchObject({ phase: "paused", durationMs: 600000, leftMs: 530000, endsAt: null });
    expect(l[1]!.session.ends()).toEqual({ sound: false, blink: true, nextPage: true });
    expect(l[2]!.session.stopwatch().carriedMs).toBe(65000);
    expect(l[2]!.session.stopwatch().laps).toEqual([65000]);
    expect(l[2]!.session.stopwatch().startedAt).toBeNull();
    expect(l[3]!.session.stopwatch().carriedMs).toBe(1000);
    expect(l[4]!.session.clock()).toMatchObject({ look: "digits", exercise: true, minutes: 435 });
    expect(l[5]!.session.clock().exercise).toBe(false);
    expect(l[0]!.rect).toEqual({ x: 50, y: 60, w: 420, h: 580 });
  });
  it("dispose arrête toutes les séances", () => {
    const w = createTimeWindows(deps());
    const a = w.add("timer");
    w.dispose();
    expect(w.list()).toHaveLength(0);
    expect(() => a.session.run({ type: "start" })).not.toThrow();
  });
});
function enc(): Uint8Array {
  return new TextEncoder().encode("{}");
}

describe("OJ7 : rouvrir un fichier ne double pas les fenêtres déjà ouvertes", () => {
  it("chaque fenêtre porte un identifiant stable, écrit dans l'enregistrement", () => {
    const w = createTimeWindows(deps());
    const a = w.add("timer");
    const b = w.add("timer");
    expect(a.uid).not.toBe(b.uid);
    expect(w.snapshot().map((s) => s.uid)).toEqual([a.uid, b.uid]);
  });
  it("enregistrer, rouvrir pendant qu'elles sont ouvertes : rien n'est ajouté", () => {
    const w = createTimeWindows(deps());
    w.add("timer");
    w.add("timer");
    const snap = w.snapshot();
    w.restore(snap);
    expect(w.list()).toHaveLength(2);
  });
  it("une fenêtre fermée depuis se rouvre ; les autres restent uniques", () => {
    const w = createTimeWindows(deps());
    const a = w.add("timer");
    w.add("clock");
    const snap = w.snapshot();
    w.close(a.id);
    w.restore(snap);
    expect(w.list().map((x) => x.session.tab()).sort()).toEqual(["clock", "timer"]);
    expect(w.list().map((x) => x.uid)).toContain(a.uid);
  });
  it("add(tab, rect) pose la fenêtre à la place donnée", () => {
    const w = createTimeWindows(deps());
    const r = { x: 5, y: 6, w: 416, h: 560 };
    expect(w.add("timer", r).rect).toEqual(r);
  });
});
