// @vitest-environment happy-dom
import { render } from "solid-js/web";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createCloud } from "../cloud/controller";
import { createCloudSession } from "../cloud/session";
import { createMemoryLibraryFiles } from "../platform/library-files";
import { fakeDrive } from "../test-support/cloud";
import { fill, newDevice } from "../test-support/environment";
import { CloudBadge, CloudDialog, FOLLOWS_TEXT, LEAVE_TEXT, NOT_REVOKED, SITES_REMINDER } from "./CloudDialog";

let dispose: () => void = () => undefined;
afterEach(() => {
  dispose();
  document.body.innerHTML = "";
});
const q = (s: string): HTMLElement | null => document.querySelector<HTMLElement>(s);
const click = (s: string): void => q(s)!.click();
const shown = async (s: string): Promise<void> => vi.waitFor(() => expect(q(s), s).not.toBeNull());

async function mount(drive = fakeDrive(), unsaved: readonly string[] = []) {
  const d = newDevice();
  await fill(d);
  const port = drive.port();
  const account = createMemoryLibraryFiles("dice");
  const cloud = createCloud({
    port,
    session: (idle, applied) => createCloudSession({ device: d, dice: { local: d.roots.die, account }, port, now: () => new Date(), idle, applied }),
    events: new EventTarget(),
    reload: async () => undefined,
  });
  const props = { close: vi.fn(), fail: vi.fn(async () => undefined), unsaved: async () => unsaved, export: vi.fn(), take: vi.fn(async () => undefined) };
  const root = document.body.appendChild(document.createElement("div"));
  dispose = render(() => (
    <>
      <CloudBadge cloud={cloud} open={() => undefined} />
      <CloudDialog cloud={cloud} {...props} />
    </>
  ), root);
  return { drive, d, port, cloud, props, account };
}

const accept = async (): Promise<void> => {
  click('[data-cloud="connect"]');
  await shown('[data-cloud="accept"]');
  click('[data-cloud="accept"]');
  await shown('[data-cloud="leave"]');
};
const askLeave = async (): Promise<void> => {
  await vi.waitFor(() => expect((q('[data-cloud="leave"]') as HTMLButtonElement).disabled).toBe(false));
  click('[data-cloud="leave"]');
  await shown('[data-cloud="confirm-leave"]');
};

describe("OU4 : boîte « Google Drive »", () => {
  it("se connecter, donner son accord, voir « à jour » et la pastille", async () => {
    const { drive } = await mount();
    expect(q(".rb-cloud-badge")).toBeNull();
    expect(document.body.textContent).toContain(FOLLOWS_TEXT);
    click('[data-cloud="connect"]');
    await shown('[data-cloud="accept"]');
    expect(document.body.textContent).toContain("noms d'élèves");
    expect(q("[data-choice]")).toBeNull();
    expect(drive.uploads).toBe(0);
    click('[data-cloud="accept"]');
    await vi.waitFor(() => expect(q(".rb-cloud-state p")?.textContent).toBe("À jour"));
    expect(q(".rb-cloud-badge")?.getAttribute("aria-label")).toContain("prof@exemple.test");
    expect(drive.uploads).toBeGreaterThan(0);
  });
  it("Drive rempli et poste avec ses profils : le choix est obligatoire", async () => {
    const first = await mount();
    await accept();
    await vi.waitFor(() => expect(q(".rb-cloud-state p")?.textContent).toBe("À jour"));
    dispose();
    document.body.innerHTML = "";
    await mount(first.drive);
    click('[data-cloud="connect"]');
    await shown('[data-choice="aside"]');
    expect((q('[data-cloud="accept"]') as HTMLButtonElement).disabled).toBe(true);
    click('[data-choice="aside"]');
    click('[data-cloud="accept"]');
    await shown('[data-cloud="leave"]');
  });
  it("se déconnecter demande confirmation, dit ce qui n'est pas parti, puis ferme la boîte", async () => {
    const { drive, d, props } = await mount();
    await accept();
    drive.down = "offline";
    d.kv.setItem("roomboard.des.son", "non");
    await askLeave();
    expect(document.body.textContent).toContain(LEAVE_TEXT);
    expect(q('[role="alert"]')?.textContent).toContain("Réglages");
    click('[data-cloud="confirm-leave"]');
    await vi.waitFor(() => expect(props.close).toHaveBeenCalled());
    expect(props.fail).toHaveBeenCalledWith(NOT_REVOKED);
  });
  it("quand un envoi serait perdu, « Rester connecté » est le bouton mis en avant ; partir reste possible", async () => {
    const { drive, d } = await mount();
    await accept();
    const primary = (): string | undefined => q(".rb-pdf-actions .rb-pdf-import")?.dataset["cloud"];
    await askLeave();
    expect(primary()).toBe("confirm-leave");
    expect(document.body.textContent).toContain(SITES_REMINDER);
    click('[data-cloud="stay"]');
    drive.down = "offline";
    d.kv.setItem("roomboard.des.son", "non");
    await askLeave();
    await shown('[role="alert"]');
    expect(primary()).toBe("stay");
    expect(document.querySelectorAll(".rb-pdf-actions button").length).toBe(2);
  });
  it("un tableau pas enregistré est nommé, et « Rester connecté » est mis en avant", async () => {
    await mount(fakeDrive(), ["Fractions.roomboard", "Annotation"]);
    await accept();
    await askLeave();
    expect(q('[role="alert"]')?.textContent).toContain("Pas enregistré dans un fichier : Fractions, Annotation.");
    expect(q(".rb-pdf-actions .rb-pdf-import")?.dataset["cloud"]).toBe("stay");
  });
  it("un collègue touche « Se connecter » pendant que le départ finit : sa boîte reste ouverte, sa connexion en cours", async () => {
    const { cloud, port, props } = await mount();
    await accept();
    let answer = (_: boolean): void => undefined;
    port.disconnect = () => new Promise((done) => (answer = done));
    await askLeave();
    click('[data-cloud="confirm-leave"]');
    await vi.waitFor(() => expect(cloud.view().phase).toBe("off"));
    q('[data-panel="cloud"]')!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await shown('[data-cloud="connect"]');
    port.connect = () => new Promise(() => undefined);
    click('[data-cloud="connect"]');
    answer(true);
    await new Promise((done) => setTimeout(done, 50));
    expect(cloud.view().connecting).toBe(true);
    expect(props.close).not.toHaveBeenCalled();
  });
  it("départ incomplet : dit", async () => {
    const { account, props } = await mount();
    await accept();
    account.clear = async () => Promise.reject(new Error("tenu"));
    await askLeave();
    click('[data-cloud="confirm-leave"]');
    await vi.waitFor(() => expect(props.fail).toHaveBeenCalledWith(expect.stringContaining("non terminée")));
  });
});
