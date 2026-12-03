import { describe, expect, it } from "vitest";
import type { KeyLike } from "./keys";
import { createSpacePress } from "./space-press";

const button = { tagName: "BUTTON" };
const canvas = { tagName: "CANVAS" };
const ev = (target: KeyLike["target"], extra: Partial<KeyLike> = {}): KeyLike => ({
  key: " ",
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  isComposing: false,
  target,
  ...extra,
});

describe("OJ7-R2 : appui bref sur Espace", () => {
  it("rend le bouton au relâchement", () => {
    const s = createSpacePress();
    s.down(ev(button), true);
    expect(s.up(ev(button))).toBe(button);
  });
  it("rend null si un pointeur s'est posé pendant l'appui", () => {
    const s = createSpacePress();
    s.down(ev(button), true);
    s.pointer();
    expect(s.up(ev(button))).toBeNull();
  });
  it("rend null sur la scène", () => {
    const s = createSpacePress();
    s.down(ev(canvas), true);
    expect(s.up(ev(canvas))).toBeNull();
  });
  it("rend null si le moteur n'a pas pris la touche", () => {
    const s = createSpacePress();
    s.down(ev(button), false);
    expect(s.up(ev(button))).toBeNull();
  });
  it("ignore la répétition", () => {
    const s = createSpacePress();
    s.down(ev(button), true);
    s.down(ev(canvas, { repeat: true }), true);
    expect(s.up(ev(button))).toBe(button);
    const t = createSpacePress();
    t.down(ev(canvas), true);
    t.down(ev(button, { repeat: true }), true);
    expect(t.up(ev(button))).toBeNull();
  });
  it("rend null si la cible du relâchement diffère", () => {
    const s = createSpacePress();
    s.down(ev(button), true);
    expect(s.up(ev({ tagName: "BUTTON" }))).toBeNull();
  });
  it("cancel oublie l'appui ; un second relâchement ne réactive pas", () => {
    const s = createSpacePress();
    s.down(ev(button), true);
    s.cancel();
    expect(s.up(ev(button))).toBeNull();
    s.down(ev(button), true);
    expect(s.up(ev(button))).toBe(button);
    expect(s.up(ev(button))).toBeNull();
  });
  it("ignore un champ de saisie", () => {
    const s = createSpacePress();
    const input = { tagName: "INPUT", type: "text" };
    s.down(ev(input), true);
    expect(s.up(ev(input))).toBeNull();
  });
});
