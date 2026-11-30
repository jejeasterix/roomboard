import { describe, expect, it } from "vitest";
import { angleOf, dragHour, dragMinute, formatClock, handAngles, handAt, newClock, randomClock, realMinutes, setExercise, spokenTime, stepClock, type ClockState } from "./clock-face";

const at1525 = new Date(2026, 10, 30, 15, 25, 10);
describe("horloge (OH14, DA-2, #20 à #22)", () => {
  it("heure actuelle : 15:25 en 24 h ; « Il est 15 h 25 »", () => {
    expect(realMinutes(at1525)).toBe(925);
    expect(formatClock(925, true)).toBe("15:25");
    expect(spokenTime(925, true)).toBe("Il est 15 h 25");
  });
  it("exercice sur 12 h : 3:25, 12:05 ; « Il est 3 h 25 », « Il est 3 h », « Il est 3 h 05 »", () => {
    expect(formatClock(205, false)).toBe("3:25");
    expect(formatClock(5, false)).toBe("12:05");
    expect(spokenTime(205, false)).toBe("Il est 3 h 25");
    expect(spokenTime(180, false)).toBe("Il est 3 h");
    expect(spokenTime(185, false)).toBe("Il est 3 h 05");
  });
  it("aspect par défaut « Aiguilles », en heure actuelle", () => {
    expect(newClock()).toEqual({ look: "hands", exercise: false, minutes: 0 });
  });
  it("l'exercice part de l'heure actuelle arrondie aux 5 min inférieures", () => {
    expect(setExercise(newClock(), true, new Date(2026, 10, 30, 15, 27, 0))).toMatchObject({ exercise: true, minutes: 205 });
    const ex = setExercise(newClock(), true, at1525);
    expect(setExercise(ex, false, at1525).exercise).toBe(false);
  });
  it("→ et ↑ : +5 min, ← et ↓ : −5 min ; 12 h boucle ; une flèche en heure actuelle passe en exercice", () => {
    const ex: ClockState = { look: "both", exercise: true, minutes: 195 };
    expect(stepClock(ex, 5, at1525).minutes).toBe(200);
    expect(stepClock(stepClock(ex, -5, at1525), -5, at1525).minutes).toBe(185);
    expect(stepClock({ ...ex, minutes: 715 }, 5, at1525).minutes).toBe(0);
    expect(stepClock({ ...ex, minutes: 0 }, -5, at1525).minutes).toBe(715);
    expect(stepClock(newClock(), 5, at1525)).toMatchObject({ exercise: true, minutes: 210 });
  });
  it("H : un multiple de 5 min tiré au hasard, jamais l'heure montrée", () => {
    for (const r of [0, 0.25, 0.5, 0.999999]) {
      for (const m of [0, 205, 710, 715]) {
        const n = randomClock({ look: "both", exercise: true, minutes: m }, () => r, at1525).minutes;
        expect(n % 5, `${r} ${m}`).toBe(0);
        expect(n, `${r} ${m}`).not.toBe(m);
        expect(n >= 0 && n < 720, `${r} ${m}`).toBe(true);
      }
    }
    expect(randomClock(newClock(), () => 0.5, at1525).exercise).toBe(true);
  });
  it("aiguilles : heures, minutes, secondes (secondes en heure actuelle seulement)", () => {
    expect(handAngles(180)).toEqual({ hour: 90, minute: 0, second: null });
    const a = handAngles(925, 30);
    expect(a.hour).toBeCloseTo(102.5, 6);
    expect(a.minute).toBeCloseTo(153, 6);
    expect(a.second).toBe(180);
  });
  it("angleOf : 12 à 0°, 3 à 90°, 6 à 180°, 9 à 270°", () => {
    expect(angleOf(0, -10)).toBeCloseTo(0, 6);
    expect(angleOf(10, 0)).toBeCloseTo(90, 6);
    expect(angleOf(0, 10)).toBeCloseTo(180, 6);
    expect(angleOf(-10, 0)).toBeCloseTo(270, 6);
  });
  it("appui à plus de 60 % du rayon : aiguille des minutes ; sinon celle des heures", () => {
    expect(handAt(61, 100)).toBe("minute");
    expect(handAt(60, 100)).toBe("hour");
    expect(handAt(10, 100)).toBe("hour");
  });
  it("aiguille des minutes tirée du 12 au 3 : 3:15 depuis 3:25 (S4)", () => {
    let m = 205;
    for (const a of [0, 30, 60, 90]) m = dragMinute(m, a);
    expect(formatClock(m, false)).toBe("3:15");
  });
  it("passer le 12 change l'heure, comme une vraie horloge", () => {
    expect(dragMinute(235, 6)).toBe(241);
    expect(dragMinute(241, 354)).toBe(239);
  });
  it("aiguille des heures : l'angle donne l'heure, arrondie à 5 min", () => {
    expect(dragHour(90)).toBe(180);
    expect(dragHour(91)).toBe(180);
    expect(dragHour(93)).toBe(185);
    expect(dragHour(359)).toBe(0);
  });
});
