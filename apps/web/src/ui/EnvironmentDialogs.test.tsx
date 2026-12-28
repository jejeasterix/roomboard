// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { backupName, createEnvironment, sizeText, type Environment } from "../app/environment";
import { createDevicePlace } from "../environment/device-place";
import type { BackupFiles, PickedSource } from "../platform/backup-files";
import { blobSource } from "../platform/zip-stored";
import { addResource, dump, fill, newDevice, type TestDevice } from "../test-support/environment";
import { BackupDialog, RestoreDialog } from "./EnvironmentDialogs";

afterEach(cleanup);
let old: TestDevice;
let fresh: TestDevice;
let disk: Map<string, Blob>;
beforeEach(async () => {
  old = newDevice();
  fresh = newDevice();
  disk = new Map();
  await fill(old);
});
const picked = (name: string, b: Blob): PickedSource => ({ name, source: blobSource(b) });
function env(device: TestDevice, joined: readonly PickedSource[] = [], over: Partial<BackupFiles> = {}): Environment & { reload: ReturnType<typeof vi.fn> } {
  const reload = vi.fn(async () => undefined);
  const files: BackupFiles = { pick: async () => null, pickJoined: async () => joined, save: async (n, b) => { disk.set(n, b); return true; }, ...over };
  return { ...createEnvironment({ device, files, appVersion: "0.1.5", now: () => new Date(2026, 11, 26, 10), reload }), reload };
}
const NAME = "RoomBoard 2026-12-26.rbbackup";
function host() {
  return { close: vi.fn(), say: vi.fn(), fail: vi.fn() };
}
const box = (c: HTMLElement, k: string): HTMLButtonElement => c.querySelector<HTMLButtonElement>(`[data-env-check="${k}"]`)!;
const act = (c: HTMLElement, k: string): HTMLButtonElement => c.querySelector<HTMLButtonElement>(`[data-env="${k}"]`)!;
async function save(joined: readonly PickedSource[] = []): Promise<Blob> {
  const h = host();
  const { container, unmount } = render(() => <BackupDialog environment={env(old, joined)} {...h} />);
  await vi.waitFor(() => expect(act(container, "save").disabled).toBe(false));
  if (joined.length > 0) {
    fireEvent.click(act(container, "join"));
    await vi.waitFor(() => expect(container.querySelectorAll("[data-env-joined]")).toHaveLength(joined.length));
  }
  fireEvent.click(act(container, "save"));
  await vi.waitFor(() => expect(h.close).toHaveBeenCalled());
  unmount();
  return disk.get(NAME)!;
}
async function openRestore(b: Blob, device = fresh, over: Partial<BackupFiles> = {}) {
  const h = host();
  const e = env(device, [], over);
  const { container } = render(() => <RestoreDialog environment={e} picked={picked(NAME, b)} {...h} />);
  await vi.waitFor(() => expect(container.querySelector("[data-env-family]") ?? (h.fail.mock.calls.length > 0 || null)).not.toBeNull());
  return { container, h, e };
}

describe("OU3 : boîte de sauvegarde", () => {
  it("une ligne cochée par famille, avec son compte ; le fichier porte la date et sa taille est dite", async () => {
    const h = host();
    const { container } = render(() => <BackupDialog environment={env(old)} {...h} />);
    await vi.waitFor(() => expect(container.querySelectorAll("[data-env-family]")).toHaveLength(5));
    expect([...container.querySelectorAll("[data-env-family]")].map((l) => [l.textContent, l.querySelector("button")!.getAttribute("aria-checked")])).toEqual([
      ["Réglages", "true"], ["Profils et barres2 éléments", "true"], ["Mes ressources2 éléments", "true"], ["Mes fonds1 élément", "true"], ["Mes dés1 élément", "true"],
    ]);
    fireEvent.click(act(container, "save"));
    await vi.waitFor(() => expect(h.say).toHaveBeenCalledWith(expect.stringMatching(/^Sauvegarde faite : RoomBoard 2026-12-26\.rbbackup, \d+ Ko\.$/)));
    expect(h.fail).not.toHaveBeenCalled();
  });
  it("une famille se déplie, un élément se décoche, la famille devient « en partie » ; il n'est pas dans le fichier", async () => {
    const h = host();
    const { container } = render(() => <BackupDialog environment={env(old)} {...h} />);
    await vi.waitFor(() => expect(box(container, "resource")).not.toBeNull());
    fireEvent.click(container.querySelector('[data-env-family="resource"] .rb-env-more')!);
    fireEvent.click(box(container, "resource:alphabet"));
    expect(box(container, "resource").getAttribute("aria-checked")).toBe("mixed");
    fireEvent.click(act(container, "save"));
    await vi.waitFor(() => expect(h.close).toHaveBeenCalled());
    const r = await openRestore(disk.get(NAME)!);
    expect(box(r.container, "resource").textContent).toContain("1 à ajouter");
  });
  it("les fichiers joints montrent leur taille et se retirent", async () => {
    const { container } = render(() => <BackupDialog environment={env(old, [picked("Leçon.roomboard", new Blob([new Uint8Array(2_400_000)])), picked("a.pdf", new Blob(["x"]))])} {...host()} />);
    fireEvent.click(act(container, "join"));
    await vi.waitFor(() => expect(container.querySelector(".rb-env-files small")!.textContent).toBe("2 fichiers, 2,4 Mo"));
    fireEvent.click(container.querySelector('[data-env-joined="a.pdf"] button')!);
    expect([...container.querySelectorAll("[data-env-joined]")].map((x) => x.textContent)).toEqual(["Leçon.roomboard2,4 Mo"]);
  });
  it("boîte d'enregistrement annulée : la nôtre reste ; échec d'écriture : dit, et l'on peut recommencer", async () => {
    const h = host();
    const answers = [async () => false, async () => { throw new Error("clé retirée"); }];
    const { container } = render(() => <BackupDialog environment={env(old, [], { save: () => answers.shift()!() })} {...h} />);
    await vi.waitFor(() => expect(act(container, "save").disabled).toBe(false));
    fireEvent.click(act(container, "save"));
    await vi.waitFor(() => expect(answers).toHaveLength(1));
    await vi.waitFor(() => expect(act(container, "save").disabled).toBe(false));
    fireEvent.click(act(container, "save"));
    await vi.waitFor(() => expect(h.fail).toHaveBeenCalledWith("Sauvegarde non faite : clé retirée"));
    expect(h.close).not.toHaveBeenCalled();
    expect(act(container, "save").disabled).toBe(false);
  });
  it("poste neuf : rien à garder, bouton gris", async () => {
    const { container } = render(() => <BackupDialog environment={env(fresh)} {...host()} />);
    await vi.waitFor(() => expect(container.textContent).toContain("Rien à garder pour l'instant"));
    expect(act(container, "save").disabled).toBe(true);
  });
});

it("OU3 : Échap ferme la boîte dès son ouverture, et encore après un échec (le bouton grisé a perdu le focus)", async () => {
  const h = host();
  const { container } = render(() => <BackupDialog environment={env(old, [], { save: async () => { throw new Error("clé retirée"); } })} {...h} />);
  await vi.waitFor(() => expect(document.activeElement).toBe(act(container, "cancel")));
  await vi.waitFor(() => expect(act(container, "save").disabled).toBe(false));
  act(container, "save").focus();
  fireEvent.click(act(container, "save"));
  act(container, "save").blur(); // ce que fait Chromium d'un bouton qui se grise
  await vi.waitFor(() => expect(h.fail).toHaveBeenCalled());
  await vi.waitFor(() => expect(container.contains(document.activeElement)).toBe(true));
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  expect(h.close).toHaveBeenCalledOnce();
});

describe("OU3 : boîte de restauration", () => {
  it("montre le contenu, puis ajoute ; rien n'est écrit avant « Restaurer »", async () => {
    const { container, h, e } = await openRestore(await save());
    expect(container.textContent).toContain("faite le 26 décembre 2026");
    expect(box(container, "resource").textContent).toContain("2 à ajouter");
    expect(await dump(fresh)).toEqual({});
    fireEvent.click(act(container, "restore"));
    await vi.waitFor(() => expect(h.close).toHaveBeenCalled());
    expect(h.say).toHaveBeenCalledWith("7 éléments ajoutés. Fermez puis rouvrez RoomBoard pour retrouver tous vos réglages.");
    expect(e.reload).toHaveBeenCalledOnce();
    expect(await createDevicePlace(fresh).list()).toHaveLength(7);
  });
  it("même nom : « Garder les deux » d'avance, « Remplacer » au choix ; réglages d'ici différents : non cochés", async () => {
    await addResource(fresh.roots.resource, "alphabet", "Alphabet", "le mien");
    fresh.kv.setItem("roomboard.des.son", "non");
    const { container, h } = await openRestore(await save());
    expect(box(container, "settings").getAttribute("aria-checked")).toBe("false");
    expect(box(container, "settings").textContent).toContain("cochez pour les remplacer");
    expect(box(container, "resource").textContent).toContain("1 à ajouter · 1 du même nom, au contenu différent");
    const radios = [...container.querySelectorAll('[data-edit="env-clash-resource"] [role="radio"]')];
    expect(radios.map((r) => [r.textContent, r.getAttribute("aria-checked")])).toEqual([["Garder les deux", "true"], ["Remplacer", "false"]]);
    fireEvent.click(radios[1]!);
    fireEvent.click(act(container, "restore"));
    await vi.waitFor(() => expect(h.say).toHaveBeenCalledWith("5 éléments ajoutés, 1 remplacé."));
    expect(await (await fresh.roots.resource.read("alphabet.rbitem")).text()).toBe("contenu de Alphabet");
    expect(fresh.kv.getItem("roomboard.des.son")).toBe("non");
  });
  it("tout est déjà là : dit, bouton gris", async () => {
    const { container } = await openRestore(await save(), old);
    expect(container.querySelector("[data-env-all-here]")).not.toBeNull();
    expect(act(container, "restore").disabled).toBe(true);
  });
  it("les fichiers joints s'enregistrent un par un ; après la restauration, la boîte reste pour eux", async () => {
    const b = await save([picked("Leçon.roomboard", new Blob(["page"]))]);
    const { container, h } = await openRestore(b);
    fireEvent.click(act(container, "restore"));
    await vi.waitFor(() => expect(act(container, "cancel").textContent).toBe("Terminer"));
    await vi.waitFor(() => expect(container.querySelector("[data-env-joined] button")).not.toBeNull());
    expect(h.close).not.toHaveBeenCalled();
    expect(container.querySelector("[data-env-result]")!.textContent).toContain("7 éléments ajoutés. Fermez puis rouvrez");
    fireEvent.click(container.querySelector("[data-env-joined] button")!);
    await vi.waitFor(() => expect(disk.has("Leçon.roomboard")).toBe(true));
    expect(await disk.get("Leçon.roomboard")!.text()).toBe("page");
  });
  it("fichier étranger : la boîte se ferme avec un message", async () => {
    const { h } = await openRestore(new Blob(["bonjour"]));
    expect(h.fail).toHaveBeenCalledWith("Ce fichier n'est pas une sauvegarde de RoomBoard.");
    expect(h.close).toHaveBeenCalled();
  });
});

it("OU3, relecture : Entrée sur une case ou un chevron fait son geste, jamais la restauration", async () => {
  const { container, h } = await openRestore(await save());
  for (const b of [container.querySelector('[data-env-family="resource"] .rb-env-more')!, box(container, "resource")]) {
    (b as HTMLElement).focus();
    fireEvent.keyDown(b, { key: "Enter" });
  }
  await new Promise((r) => setTimeout(r, 30));
  expect(await dump(fresh)).toEqual({});
  expect(h.say).not.toHaveBeenCalled();
});
it("OU3, relecture : clé retirée juste après la restauration : le bilan reste juste", async () => {
  const b = await save([picked("Leçon.roomboard", new Blob(["page"]))]);
  const h = host();
  const e = env(fresh);
  let n = 0;
  const { container } = render(() => <RestoreDialog environment={{ ...e, examine: (p, part) => (n++ === 0 ? e.examine(p, part) : Promise.reject(new Error("clé retirée"))) }} picked={picked(NAME, b)} {...h} />);
  await vi.waitFor(() => expect(act(container, "restore").disabled).toBe(false));
  fireEvent.click(act(container, "restore"));
  await vi.waitFor(() => expect(h.say).toHaveBeenCalledWith(expect.stringContaining("7 éléments ajoutés")));
  expect(h.fail).not.toHaveBeenCalled();
  expect(h.close).toHaveBeenCalled();
});

it("nom et tailles", () => {
  expect(backupName(new Date(2027, 0, 5))).toBe("RoomBoard 2027-01-05.rbbackup");
  expect([1, 45_000, 1_000_000, 2_400_000, 45_300_000, 1_200_000_000].map(sizeText)).toEqual(["1 Ko", "45 Ko", "1 Mo", "2,4 Mo", "45 Mo", "1,2 Go"]);
});
