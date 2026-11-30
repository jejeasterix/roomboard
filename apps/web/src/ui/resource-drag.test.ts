// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { DRAG_THRESHOLD_PX, startResourceDrag } from "./resource-drag";

const stages = document.createElement("div");
stages.className = "rb-stages";
document.body.append(stages);
afterEach(() => document.querySelectorAll(".rb-drag-ghost").forEach((g) => g.remove()));

function card() {
  const c = document.createElement("div");
  c.setPointerCapture = vi.fn();
  c.releasePointerCapture = vi.fn();
  document.body.append(c);
  return c;
}
const ev = (type: string, x: number, y: number) => new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, bubbles: true });
const evAs = (type: string, x: number, y: number, pointerType: string) => {
  const e = ev(type, x, y);
  Object.defineProperty(e, "pointerType", { value: pointerType });
  return e;
};
function down(c: HTMLElement, onDrop: (p: { x: number; y: number }) => void, hits: Element[], pointerType = "mouse") {
  const e = evAs("pointerdown", 10, 10, pointerType);
  Object.defineProperty(e, "currentTarget", { value: c });
  startResourceDrag(e, onDrop, { label: "Moitié", hits: () => hits });
}

describe("C4 : glisser une ressource", () => {
  it("C4 : lâcher au-dessus de la scène : onDrop au point client, fantôme retiré", () => {
    const c = card();
    const onDrop = vi.fn();
    down(c, onDrop, [stages]);
    c.dispatchEvent(ev("pointermove", 200, 150));
    expect(document.querySelector(".rb-drag-ghost")?.textContent).toBe("Moitié");
    c.dispatchEvent(ev("pointerup", 300, 250));
    expect(onDrop).toHaveBeenCalledWith({ x: 300, y: 250 });
    expect(document.querySelector(".rb-drag-ghost")).toBeNull();
  });

  it("C4 : lâcher hors de la scène : rien", () => {
    const c = card();
    const onDrop = vi.fn();
    down(c, onDrop, [document.body]);
    c.dispatchEvent(ev("pointermove", 200, 150));
    c.dispatchEvent(ev("pointerup", 200, 150));
    expect(onDrop).not.toHaveBeenCalled();
  });

  it("C4 : lâcher sur le panneau, au-dessus de la scène : rien (D28)", () => {
    const c = card();
    const onDrop = vi.fn();
    const popover = document.createElement("div");
    popover.className = "rb-popover";
    const inPanel = document.createElement("span");
    popover.append(inPanel);
    stages.append(popover);
    down(c, onDrop, [inPanel, popover, stages]);
    c.dispatchEvent(ev("pointermove", 200, 150));
    c.dispatchEvent(ev("pointerup", 200, 150));
    expect(onDrop).not.toHaveBeenCalled();
    popover.remove();
  });

  it("C4 : sous le seuil : un clic, pas un glisser", () => {
    const c = card();
    const onDrop = vi.fn();
    down(c, onDrop, [stages]);
    c.dispatchEvent(ev("pointermove", 10 + DRAG_THRESHOLD_PX - 1, 10));
    c.dispatchEvent(ev("pointerup", 10 + DRAG_THRESHOLD_PX - 1, 10));
    expect(onDrop).not.toHaveBeenCalled();
    expect(document.querySelector(".rb-drag-ghost")).toBeNull();
  });

  it("C4 : au doigt, mouvement vertical dominant : la liste défile, pas de glisser (4)", () => {
    const c = card();
    const onDrop = vi.fn();
    down(c, onDrop, [stages], "touch");
    c.dispatchEvent(evAs("pointermove", 12, 60, "touch"));
    expect(document.querySelector(".rb-drag-ghost")).toBeNull();
    c.dispatchEvent(evAs("pointermove", 200, 60, "touch"));
    c.dispatchEvent(evAs("pointerup", 200, 60, "touch"));
    expect(document.querySelector(".rb-drag-ghost")).toBeNull();
    expect(onDrop).not.toHaveBeenCalled();
    expect(c.releasePointerCapture).toHaveBeenCalled();
  });

  it("C4 : au doigt, mouvement horizontal dominant : glisser vers la scène (4)", () => {
    const c = card();
    const onDrop = vi.fn();
    down(c, onDrop, [stages], "touch");
    c.dispatchEvent(evAs("pointermove", 60, 14, "touch"));
    expect(document.querySelector(".rb-drag-ghost")).not.toBeNull();
    c.dispatchEvent(evAs("pointerup", 300, 250, "touch"));
    expect(onDrop).toHaveBeenCalledWith({ x: 300, y: 250 });
  });

  it("C4 : à la souris, mouvement vertical : glisser comme avant (4)", () => {
    const c = card();
    const onDrop = vi.fn();
    down(c, onDrop, [stages]);
    c.dispatchEvent(ev("pointermove", 12, 60));
    expect(document.querySelector(".rb-drag-ghost")).not.toBeNull();
    c.dispatchEvent(ev("pointerup", 12, 60));
    expect(onDrop).toHaveBeenCalledWith({ x: 12, y: 60 });
  });

  it("C4 : capture perdue (carte démontée pendant le glisser) : glisser annulé, fantôme retiré (9)", () => {
    const c = card();
    const onDrop = vi.fn();
    down(c, onDrop, [stages]);
    c.dispatchEvent(ev("pointermove", 200, 150));
    c.dispatchEvent(ev("lostpointercapture", 200, 150));
    expect(document.querySelector(".rb-drag-ghost")).toBeNull();
    c.dispatchEvent(ev("pointerup", 300, 250));
    expect(onDrop).not.toHaveBeenCalled();
  });

  it("C4 : Échap annule", () => {
    const c = card();
    const onDrop = vi.fn();
    down(c, onDrop, [stages]);
    c.dispatchEvent(ev("pointermove", 200, 150));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    c.dispatchEvent(ev("pointerup", 300, 250));
    expect(onDrop).not.toHaveBeenCalled();
    expect(document.querySelector(".rb-drag-ghost")).toBeNull();
  });

  it("OH46 : accept fourni remplace le refus vertical au doigt", () => {
    const c = card();
    const onDrop = vi.fn();
    const e = evAs("pointerdown", 10, 10, "touch");
    Object.defineProperty(e, "currentTarget", { value: c });
    startResourceDrag(e, onDrop, { label: "12 × 7 = 84", hits: () => [stages], accept: () => true });
    c.dispatchEvent(ev("pointermove", 10, 60));
    expect(document.querySelector(".rb-drag-ghost")).not.toBeNull();
    c.dispatchEvent(ev("pointerup", 10, 80));
    expect(onDrop).toHaveBeenCalledWith({ x: 10, y: 80 });
  });
});
