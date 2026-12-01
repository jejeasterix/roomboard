import { describe, expect, it, vi } from "vitest";
import { ACTIVITIES_BASE, createModelCode, missingModelFile, sharedModelCode } from "./model-code";
import { MOTEUR, QUIZ, CARTES } from "./catalog";

const files = (fail = false) => {
  const read = vi.fn(async (f: string): Promise<Blob> => {
    if (fail) throw new Error(missingModelFile(f));
    return new Blob([`// ${f}`]);
  });
  return { read };
};

describe("model-code", () => {
  it("adresses : moteur puis plateau, sous ./activites/", async () => {
    const f = files();
    const code = await createModelCode(f)(QUIZ);
    expect(ACTIVITIES_BASE).toBe("./activites/");
    expect(f.read.mock.calls.map((c) => c[0]).sort()).toEqual([MOTEUR.css, MOTEUR.js, QUIZ.plateau].sort());
    expect(code.css).toBe(`// ${MOTEUR.css}`);
    expect(code.js).toBe(`// ${MOTEUR.js}\n// ${QUIZ.plateau}`);
  });
  it("deux lectures du même type : un seul fetch", async () => {
    const f = files();
    const load = createModelCode(f);
    const [a, b] = await Promise.all([load(QUIZ), load(QUIZ)]);
    await load(QUIZ);
    expect(f.read).toHaveBeenCalledTimes(3);
    expect(b).toEqual(a);
    await load(CARTES);
    expect(f.read.mock.calls.length).toBeGreaterThan(3);
  });
  it("échec non gardé : deuxième essai relit", async () => {
    let fail = true;
    const read = vi.fn(async (f: string): Promise<Blob> => {
      if (fail) throw new Error(missingModelFile(f));
      return new Blob(["x"]);
    });
    const load = createModelCode({ read });
    await expect(load(QUIZ)).rejects.toThrow("type d'activité introuvable : ");
    const n = read.mock.calls.length;
    fail = false;
    await expect(load(QUIZ)).resolves.toEqual({ css: "x", js: "x\nx" });
    expect(read.mock.calls.length).toBeGreaterThan(n);
  });
  it("message d'un type introuvable", () => {
    expect(missingModelFile("quiz/1/quiz.js")).toBe("type d'activité introuvable : quiz/1/quiz.js");
  });
  it("sharedModelCode : un seul chargeur partagé", () => {
    expect(sharedModelCode()).toBe(sharedModelCode());
  });
});
