// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { openReportDialog, REPORT_FAILED, REPORT_SAVED } from "./report-dialog";

const click = (name: string): void => document.querySelector<HTMLButtonElement>(`[data-report="${name}"]`)!.click();
const said = (): string => document.querySelector('.rb-report [role="status"]')!.textContent ?? "";
beforeEach(() => void (document.body.innerHTML = ""));

describe("rapport montré avant l'enregistrement (OV81)", () => {
  it("contenu entier montré, rien d'enregistré sans appui ; enregistrement annulé : aucun mot", async () => {
    const save = vi.fn(async () => false);
    openReportDialog(document, "Rapport\nligne", save);
    expect(document.querySelector("textarea")!.value).toBe("Rapport\nligne");
    expect(save).not.toHaveBeenCalled();
    click("enregistrer");
    await Promise.resolve();
    await Promise.resolve();
    expect(said()).toBe("");
    expect(document.querySelector(".rb-report")).not.toBeNull();
  });
  it("enregistré ou refusé par le disque : dit ; une seule fenêtre ; « Fermer » la retire", async () => {
    let fail = false;
    openReportDialog(document, "x", async () => { if (fail) throw new Error("disque"); return true; });
    openReportDialog(document, "y", async () => true);
    expect(document.querySelectorAll(".rb-report")).toHaveLength(1);
    click("enregistrer");
    await vi.waitFor(() => expect(said()).toBe(REPORT_SAVED));
    fail = true;
    click("enregistrer");
    await vi.waitFor(() => expect(said()).toBe(REPORT_FAILED));
    click("fermer");
    await vi.waitFor(() => expect(document.querySelector(".rb-report")).toBeNull());
  });
});
