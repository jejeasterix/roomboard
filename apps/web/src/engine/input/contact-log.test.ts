import { describe, expect, it } from "vitest";
import { createTouchLog } from "./contact-log";

describe("relevé des touchers (OJ85, déc. 3)", () => {
  it("garde la plus grande taille lue, la gomme et la fin ; le plus récent d'abord ; 5 au plus", () => {
    const log = createTouchLog();
    log.start(1, 30, 28);
    log.grow(1, 34, 26);
    log.end(1, false);
    log.start(2, 0, 0);
    log.end(2, false);
    log.start(3, 120, 110);
    log.eraser(3);
    log.end(3, true);
    expect(log.entries()).toEqual([
      { width: 120, height: 110, sized: true, eraser: true, cancelled: true, done: true },
      { width: 0, height: 0, sized: false, eraser: false, cancelled: false, done: true },
      { width: 34, height: 28, sized: true, eraser: false, cancelled: false, done: true },
    ]);
    for (let i = 10; i < 20; i++) log.start(i, 10, 10);
    expect(log.entries()).toHaveLength(5);
  });

  it("raison d'un refus : la première est gardée (celle de la pose), effacée si la gomme s'ouvre ensuite ; un identifiant réutilisé ouvre une ligne neuve", () => {
    const log = createTouchLog();
    log.start(1, 120, 120);
    log.refuse(1, { why: "tool", tool: "select" });
    log.refuse(1, { why: "late" });
    expect(log.entries()[0]?.refusal).toEqual({ why: "tool", tool: "select" });
    log.eraser(1);
    expect(log.entries()[0]?.refusal).toBeUndefined();
    log.end(1, false);
    log.start(1, 20, 20);
    expect(log.entries()).toHaveLength(2);
    log.refuse(7, { why: "late" });
    expect(log.entries()).toHaveLength(2);
  });

  it("prévient ses abonnés ; vider retire tout", () => {
    const log = createTouchLog();
    let n = 0;
    const off = log.subscribe(() => n++);
    log.start(1, 10, 10);
    log.clear();
    expect(log.entries()).toEqual([]);
    expect(n).toBe(2);
    off();
    log.start(2, 10, 10);
    expect(n).toBe(2);
  });
});
