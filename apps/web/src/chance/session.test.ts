import { describe, expect, it } from "vitest";
import { createChanceSession, MAX_DICE, MIN_DICE, START_DICE } from "./session";

describe("chance/session (#9, #14)", () => {
  it("dés : 2 au départ, bornés de 1 à 6", () => {
    const s = createChanceSession();
    expect(s.diceCount()).toBe(START_DICE);
    s.setDiceCount(9);
    expect(s.diceCount()).toBe(MAX_DICE);
    s.setDiceCount(0);
    expect(s.diceCount()).toBe(MIN_DICE);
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
