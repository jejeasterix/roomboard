// @vitest-environment happy-dom
import { render } from "solid-js/web";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createCloud } from "../cloud/controller";
import { createCloudSession, memorySnapshots } from "../cloud/session";
import { fakeDrive } from "../test-support/cloud";
import { fill, newDevice } from "../test-support/environment";
import { CloudBadge, CloudDialog, LEAVE_TEXT, NOT_REVOKED, SITES_REMINDER } from "./CloudDialog";

let dispose: () => void = () => undefined;
afterEach(() => {
  dispose();
  document.body.innerHTML = "";
});
const q = (s: string): HTMLElement | null => document.querySelector<HTMLElement>(s);
const click = (s: string): void => q(s)!.click();
const shown = async (s: string): Promise<void> => vi.waitFor(() => expect(q(s), s).not.toBeNull());

async function mount() {
  const drive = fakeDrive();
  const d = newDevice();
  await fill(d);
  const port = drive.port();
  const cloud = createCloud({
    port,
    session: (idle, applied) => createCloudSession({ device: d, port, snapshots: memorySnapshots(), now: () => new Date(), idle, applied }),
    copies: async () => [],
    events: new EventTarget(),
    reload: async () => undefined,
    forget: async () => undefined,
  });
  const props = { close: vi.fn(), say: vi.fn(), fail: vi.fn(async () => undefined), export: vi.fn(), take: vi.fn(async () => undefined), restart: vi.fn() };
  const root = document.body.appendChild(document.createElement("div"));
  dispose = render(() => (
    <>
      <CloudBadge cloud={cloud} open={() => undefined} />
      <CloudDialog cloud={cloud} {...props} />
    </>
  ), root);
  return { drive, d, cloud, props };
}

describe("OU4 : boîte « Google Drive »", () => {
  it("se connecter, donner son accord avec un choix, voir « à jour » et la pastille", async () => {
    const { drive } = await mount();
    expect(q(".rb-cloud-badge")).toBeNull();
    click('[data-cloud="connect"]');
    await shown('[data-cloud="accept"]');
    expect(document.body.textContent).toContain("noms d'élèves");
    expect((q('[data-cloud="accept"]') as HTMLButtonElement).disabled).toBe(true);
    expect(drive.uploads).toBe(0);
    click('[data-choice="mine"]');
    click('[data-cloud="accept"]');
    await vi.waitFor(() => expect(q(".rb-cloud-state p")?.textContent).toBe("À jour"));
    expect(q(".rb-cloud-badge")?.getAttribute("aria-label")).toContain("prof@exemple.test");
    expect(drive.uploads).toBeGreaterThan(0);
  });
  it("se déconnecter demande confirmation, dit ce qui n'est pas parti, puis repart de zéro", async () => {
    const { drive, d, props } = await mount();
    click('[data-cloud="connect"]');
    await shown('[data-choice="mine"]');
    click('[data-choice="mine"]');
    click('[data-cloud="accept"]');
    await shown('[data-cloud="leave"]');
    drive.down = "offline";
    d.kv.setItem("roomboard.des.son", "non");
    await vi.waitFor(() => expect((q('[data-cloud="leave"]') as HTMLButtonElement).disabled).toBe(false));
    click('[data-cloud="leave"]');
    await shown('[data-cloud="confirm-leave"]');
    expect(document.body.textContent).toContain(LEAVE_TEXT);
    expect(q('[role="alert"]')?.textContent).toContain("Réglages");
    click('[data-cloud="confirm-leave"]');
    await vi.waitFor(() => expect(props.restart).toHaveBeenCalled());
    expect(props.fail).toHaveBeenCalledWith(NOT_REVOKED);
  });
  it("quand un envoi serait perdu, « Rester connecté » est le bouton mis en avant ; partir reste possible", async () => {
    const { drive, d } = await mount();
    click('[data-cloud="connect"]');
    await shown('[data-choice="mine"]');
    click('[data-choice="mine"]');
    click('[data-cloud="accept"]');
    await shown('[data-cloud="leave"]');
    const primary = (): string | undefined => q(".rb-pdf-actions .rb-pdf-import")?.dataset["cloud"];
    await vi.waitFor(() => expect((q('[data-cloud="leave"]') as HTMLButtonElement).disabled).toBe(false));
    click('[data-cloud="leave"]');
    await shown('[data-cloud="confirm-leave"]');
    expect(primary()).toBe("confirm-leave");
    expect(document.body.textContent).toContain(SITES_REMINDER);
    click('[data-cloud="stay"]');
    drive.down = "offline";
    d.kv.setItem("roomboard.des.son", "non");
    await vi.waitFor(() => expect((q('[data-cloud="leave"]') as HTMLButtonElement).disabled).toBe(false));
    click('[data-cloud="leave"]');
    await shown('[role="alert"]');
    expect(primary()).toBe("stay");
    expect(q('[data-cloud="confirm-leave"]')).not.toBeNull();
    expect(document.querySelectorAll(".rb-pdf-actions button").length).toBe(2);
  });
  it("départ incomplet : dit, puis la page repart sans les tableaux ouverts", async () => {
    const { d, props } = await mount();
    click('[data-cloud="connect"]');
    await shown('[data-choice="fresh"]');
    click('[data-choice="fresh"]');
    click('[data-cloud="accept"]');
    await shown('[data-cloud="leave"]');
    await d.roots.resource.write("tenu.rbitem", new Blob(["x"]));
    d.roots.resource.remove = async () => Promise.reject(new Error("tenu"));
    await vi.waitFor(() => expect((q('[data-cloud="leave"]') as HTMLButtonElement).disabled).toBe(false));
    click('[data-cloud="leave"]');
    await shown('[data-cloud="confirm-leave"]');
    click('[data-cloud="confirm-leave"]');
    await vi.waitFor(() => expect(props.restart).toHaveBeenCalled());
    expect(props.fail).toHaveBeenCalledWith(expect.stringContaining("non terminée"));
  });
});
