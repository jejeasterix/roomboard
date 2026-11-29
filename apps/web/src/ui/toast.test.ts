import { afterEach, describe, expect, it, vi } from "vitest";
import { clearToast, currentToast, fontNoticeToast, showToast, TOAST_LINE_MS, TOAST_MAX_LINES, TOAST_MS } from "./toast";

afterEach(() => {
  clearToast();
  vi.useRealTimers();
});

describe("bandeau (toast.ts, design-l4, L4-16)", () => {
  it("bandeau (toast.ts) : montré 4 s par défaut, puis effacé", () => {
    vi.useFakeTimers();
    expect(TOAST_MS).toBe(4000);
    showToast({ text: "Envoyé au tableau :", strong: "page 2" });
    expect(currentToast()).toEqual({ text: "Envoyé au tableau :", strong: "page 2" });
    vi.advanceTimersByTime(TOAST_MS - 1);
    expect(currentToast()).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(currentToast()).toBeNull();
  });
  it("bandeau (toast.ts) : un seul à la fois ; le suivant remplace le premier et repart pour sa durée", () => {
    vi.useFakeTimers();
    showToast({ text: "a" });
    vi.advanceTimersByTime(3000);
    showToast({ text: "b" }, 2000);
    expect(currentToast()).toEqual({ text: "b" });
    // t = 4500 : le minuteur de « a » (4000) aurait déjà effacé « b » s'il n'était pas arrêté
    vi.advanceTimersByTime(1500);
    expect(currentToast()).toEqual({ text: "b" });
    vi.advanceTimersByTime(499);
    expect(currentToast()).toEqual({ text: "b" });
    vi.advanceTimersByTime(1);
    expect(currentToast()).toBeNull();
  });
  it("bandeau (toast.ts) : clearToast efface tout de suite ; le minuteur effacé ne touche pas l'avis suivant", () => {
    vi.useFakeTimers();
    showToast({ text: "a" });
    clearToast();
    expect(currentToast()).toBeNull();
    showToast({ text: "b" }, 10000);
    vi.advanceTimersByTime(TOAST_MS);
    expect(currentToast()).toEqual({ text: "b" });
  });
  it("OH1 (D16, H1-4) : fontNoticeToast : 3 lignes au plus, puis le reste ; durée TOAST_MS + 2 s par ligne au-delà de la première", () => {
    expect([TOAST_MAX_LINES, TOAST_LINE_MS]).toEqual([3, 2000]);
    expect(fontNoticeToast([])).toBeNull();
    expect(fontNoticeToast(["a"])).toEqual({ message: { tone: "info", text: "a", lines: [] }, ms: 4000 });
    expect(fontNoticeToast(["a", "b", "c"])).toEqual({ message: { tone: "info", text: "a", lines: ["b", "c"] }, ms: 8000 });
    expect(fontNoticeToast(["a", "b", "c", "d"])).toEqual({ message: { tone: "info", text: "a", lines: ["b", "c", "Et 1 autre police remplacée."] }, ms: 10000 });
    expect(fontNoticeToast(["a", "b", "c", "d", "e", "f"])?.message.lines).toEqual(["b", "c", "Et 3 autres polices remplacées."]);
  });
});
