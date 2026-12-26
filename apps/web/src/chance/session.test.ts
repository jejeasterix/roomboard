import { describe, expect, it } from "vitest";
import { createChanceSession, MAX_DICE } from "./session";

describe("chance/session (#9, #14)", () => {
  it("dés : deux à six faces au départ ; ajouter et retirer par sorte, de 1 à 6 en tout (OT76)", () => {
    const s = createChanceSession();
    expect(s.dice()).toEqual(["d6", "d6"]);
    s.addDie("d20");
    expect(s.dice()).toEqual(["d6", "d6", "d20"]);
    s.removeDie("d6");
    s.removeDie("d6");
    expect(s.dice()).toEqual(["d20"]);
    s.removeDie("d20"); // jamais zéro dé
    expect(s.dice()).toEqual(["d20"]);
    for (let i = 0; i < 9; i++) s.addDie("d4");
    expect(s.dice()).toHaveLength(MAX_DICE);
  });
  it("dés rangés par sorte ; sorte courante : la dernière touchée, puis une sorte présente", () => {
    const s = createChanceSession();
    expect(s.currentDie()).toBe("d6");
    s.addDie("d4");
    expect(s.dice()).toEqual(["d4", "d6", "d6"]);
    expect(s.currentDie()).toBe("d4");
    s.removeDie("d4");
    expect(s.currentDie()).toBe("d6");
  });
  it("OT79 : le dé à cent faces compte pour deux dans la limite de six", () => {
    const s = createChanceSession();
    s.addDie("d100");
    s.addDie("d100");
    expect(s.dice()).toEqual(["d6", "d6", "d100", "d100"]);
    expect(s.canAdd("d4")).toBe(false);
    s.removeDie("d6");
    expect(s.canAdd("d100")).toBe(false);
    expect(s.canAdd("d4")).toBe(true);
  });
  it("OT79 : bonus de −20 à +20, 0 au départ ; opération « + » au départ ; gardés pour la séance", () => {
    const s = createChanceSession();
    expect([s.bonus(), s.op()]).toEqual([0, "+"]);
    for (let i = 0; i < 25; i++) s.setBonus(s.bonus() + 1);
    expect(s.bonus()).toBe(20);
    s.setBonus(-99);
    expect(s.bonus()).toBe(-20);
    s.setOp("×");
    expect(s.op()).toBe("×");
  });
  it("OT79 : dés de l'enseignant après les autres ; un dé supprimé quitte le jet, jamais vide", () => {
    const s = createChanceSession();
    s.addDie("x:a");
    s.addDie("d4");
    expect(s.dice()).toEqual(["d4", "d6", "d6", "x:a"]);
    s.keepDice((id) => id !== "x:a");
    expect(s.dice()).toEqual(["d4", "d6", "d6"]);
    s.keepDice(() => false);
    expect(s.dice()).toEqual(["d6"]);
    expect(s.currentDie()).toBe("d6");
  });
  it("tirés par liste ; reset les vide", () => {
    const s = createChanceSession();
    s.markDrawn("a", 1);
    s.markDrawn("a", 3);
    s.markDrawn("b", 0);
    expect([...s.drawn("a")].sort()).toEqual([1, 3]);
    s.reset("a");
    expect(s.drawn("a").size).toBe(0);
    expect(s.drawn("b").has(0)).toBe(true);
  });
  it("follow : noms changés (écriture ou annulation) : tirés remis à zéro ; mêmes noms : gardés", () => {
    const s = createChanceSession();
    s.follow("a", ["Alice", "Bruno"]);
    s.markDrawn("a", 0);
    s.follow("a", ["Alice", "Bruno"]);
    expect(s.drawn("a").has(0)).toBe(true);
    s.follow("a", ["Bruno"]);
    expect(s.drawn("a").size).toBe(0);
  });
  it("vue, liste choisie et places : en mémoire, par séance", () => {
    const s = createChanceSession();
    expect(s.view()).toBe("list");
    s.setView("wheel");
    expect(s.view()).toBe("wheel");
    expect(s.listId()).toBeNull();
    s.setListId("a");
    expect(s.listId()).toBe("a");
    expect(s.place("dice")).toBeNull();
    s.setPlace("dice", { x: 10, y: 20 });
    expect(s.place("dice")).toEqual({ x: 10, y: 20 });
    expect(createChanceSession().place("dice")).toBeNull();
  });
});
